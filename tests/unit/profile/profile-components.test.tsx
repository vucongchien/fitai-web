import { fireEvent, screen, waitFor } from "@testing-library/react";

import { ProfileSettingsView } from "../../../src/features/profile/components/profile-settings-view";
import { mapRawDataToProfileViewModel } from "../../../src/features/profile/model/profile.mapper";
import {
  createProfileImageUploadServerAction,
  updateIdentityServerAction,
} from "../../../src/features/profile/server/profile-actions";
import { renderWithIntl } from "../../support/intl";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
  }),
}));

vi.mock("../../../src/features/profile/server/profile-actions", () => ({
  updateProfileServerAction: vi.fn().mockResolvedValue({ success: true, message: "ok" }),
  reportInjuryServerAction: vi.fn().mockResolvedValue({ success: true }),
  recoverInjuryServerAction: vi.fn().mockResolvedValue({ success: true }),
  updateIdentityServerAction: vi.fn().mockResolvedValue({
    success: true,
    fullName: "Emma Tran",
    avatarUrl: "https://cdn.fitai.io/avatars/emma.png",
    message: "Updated",
  }),
  createProfileImageUploadServerAction: vi.fn().mockResolvedValue({
    success: true,
    uploadUrl: "https://s3.amazonaws.com/presigned-put",
    publicUrl: "https://cdn.fitai.io/avatars/emma.png",
  }),
}));

describe("profile UI Components - ProfileSettingsView", () => {
  const mockProfileData = mapRawDataToProfileViewModel({
    user: { name: "Emma Nguyen", level: 10 },
    profileProto: { weightKg: 68.5, heightCm: 175, targetWeightKg: 65, bodyFatPercent: 18.5 },
    prListProto: [{ exerciseName: "Barbell Deadlift", weight: 140, reps: 1, oneRepMax: 140 }],
    statsProto: { totalWorkouts: 48, activeStreakDays: 12, totalCaloriesKcal: 12_500 },
  });

  it("renders profile settings page with exact Duolingo layout sections", () => {
    renderWithIntl(<ProfileSettingsView profile={mockProfileData} />);

    expect(screen.getByText("Settings")).toBeInTheDocument();

    // Group 0: Public Profile
    expect(screen.getByText("Public Profile")).toBeInTheDocument();
    expect(screen.getByText("Name & Avatar")).toBeInTheDocument();
    expect(screen.getByText("Emma Nguyen")).toBeInTheDocument();

    // Group 1: Training & Health Profile
    expect(screen.getByText("Training & Health Profile")).toBeInTheDocument();
    expect(screen.getByText("Personal Info")).toBeInTheDocument();
    expect(screen.getByText("Body Metrics")).toBeInTheDocument();
    expect(screen.getByText("Training Goals")).toBeInTheDocument();
    expect(screen.getByText("Available Equipment")).toBeInTheDocument();
    expect(screen.getByText("Injury Management")).toBeInTheDocument();

    // Group 2: Preferences & Membership
    expect(screen.getByText("Preferences & Membership")).toBeInTheDocument();
    expect(screen.getByText("Membership Plan")).toBeInTheDocument();

    // Notification Channels
    expect(screen.getByText("Notification Channels")).toBeInTheDocument();

    // Group 3: Support
    expect(screen.getByText("Support")).toBeInTheDocument();
    expect(screen.getByText("Send Feedback & Help")).toBeInTheDocument();

    // Bottom
    expect(screen.getByText("LOG OUT")).toBeInTheDocument();
  });

  it("offers a member the Brand Partner application", () => {
    renderWithIntl(<ProfileSettingsView profile={mockProfileData} />);
    expect(screen.getByRole("link", { name: /become a brand partner/i })).toHaveAttribute(
      "href",
      "/partner#register",
    );
  });

  it("sends a brand partner to their dashboard instead", () => {
    renderWithIntl(<ProfileSettingsView isBrandAccount profile={mockProfileData} />);
    expect(screen.queryByRole("link", { name: /become a brand partner/i })).toBeNull();
    expect(screen.getByRole("link", { name: /brand dashboard/i })).toHaveAttribute(
      "href",
      "/partner/dashboard",
    );
  });

  it("opens modal when clicking a settings item", () => {
    renderWithIntl(<ProfileSettingsView profile={mockProfileData} />);

    const item = screen.getByText("Body Metrics");
    fireEvent.click(item);

    expect(screen.getByText("Current Weight (kg)")).toBeInTheDocument();
  });

  it("opens Training Goals modal when clicking Training Goals item", () => {
    renderWithIntl(<ProfileSettingsView profile={mockProfileData} />);

    const item = screen.getByText("Training Goals");
    fireEvent.click(item);

    expect(screen.getByText("Experience Level")).toBeInTheDocument();
    expect(screen.getByText("Primary Goals (Select at least 1)")).toBeInTheDocument();
  });

  it("opens Support Feedback modal when clicking Send Feedback & Help", () => {
    renderWithIntl(<ProfileSettingsView profile={mockProfileData} />);

    const item = screen.getByText("Send Feedback & Help");
    fireEvent.click(item);

    expect(screen.getByText("Send Feedback")).toBeInTheDocument();
  });

  it("handles logout button trigger", async () => {
    const originalFetch = global.fetch;
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    global.fetch = fetchMock;

    renderWithIntl(<ProfileSettingsView profile={mockProfileData} />);

    const logoutBtn = screen.getByText("LOG OUT");
    fireEvent.click(logoutBtn);

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/logout", {
      method: "POST",
    });

    global.fetch = originalFetch;
  });

  it("opens Name & Avatar modal and updates display name via updateIdentityServerAction", async () => {
    renderWithIntl(<ProfileSettingsView profile={mockProfileData} />);

    fireEvent.click(screen.getByText("Name & Avatar"));
    const input = screen.getByLabelText("Display Name");
    expect(input).toHaveValue("Emma Nguyen");

    fireEvent.change(input, { target: { value: "Emma Tran" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(updateIdentityServerAction).toHaveBeenCalledWith({ fullName: "Emma Tran" });
    });

    await waitFor(() => {
      expect(screen.getByText("Emma Tran")).toBeInTheDocument();
    });
  });

  it("uploads selected avatar via presigned URL and saves identity", async () => {
    const originalFetch = global.fetch;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    global.fetch = fetchMock;
    URL.createObjectURL = vi.fn(() => "blob:mock-avatar");
    URL.revokeObjectURL = vi.fn();

    renderWithIntl(<ProfileSettingsView profile={mockProfileData} />);

    fireEvent.click(screen.getByText("Name & Avatar"));

    const file = new File(["avatar-bytes"], "avatar.png", { type: "image/png" });
    const fileInput = screen.getByTestId("avatar-file-input");
    fireEvent.change(fileInput, { target: { files: [file] } });

    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(createProfileImageUploadServerAction).toHaveBeenCalledWith({
        fileName: "avatar.png",
        contentType: "image/png",
      });
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("https://s3.amazonaws.com/presigned-put", {
        method: "PUT",
        headers: { "Content-Type": "image/png" },
        body: file,
      });
    });

    await waitFor(() => {
      expect(updateIdentityServerAction).toHaveBeenCalledWith({
        avatarUrl: "https://cdn.fitai.io/avatars/emma.png",
      });
    });

    global.fetch = originalFetch;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });
});
