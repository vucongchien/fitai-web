import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../support/intl";
const { mockRefresh, mockShowToast, mockLogBodyMetrics, mockSignUpload } = vi.hoisted(() => ({
  mockRefresh: vi.fn(),
  mockShowToast: vi.fn(),
  mockLogBodyMetrics: vi.fn(),
  mockSignUpload: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));
vi.mock("@/shared/ui/toast/toast-context", () => ({
  useToast: () => ({ showToast: mockShowToast }),
}));
vi.mock("@/features/profile/server/profile-actions", () => ({
  logBodyMetricsServerAction: mockLogBodyMetrics,
  createProfileImageUploadServerAction: mockSignUpload,
}));

import { LogMetricsModal } from "@/features/progress/ui/log-metrics-modal";
import { toast } from "@/shared/ui/toast";

vi.mock("@/shared/ui/toast", () => ({
  toast: { error: vi.fn(() => "metrics-validation"), dismiss: vi.fn() },
}));

describe("LogMetricsModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("marks an invalid weight and notifies before calling the server action", () => {
    renderWithIntl(
      <LogMetricsModal
        isOpen
        onClose={vi.fn()}
        defaultWeightKg={72}
        defaultBodyFatPercent={18}
        defaultHeightCm={175}
      />,
    );

    const weightInput = screen.getByLabelText(/Weight \(kg\)/i);
    fireEvent.change(weightInput, { target: { value: "10" } });
    fireEvent.submit(weightInput.closest("form")!);

    const message = "Please enter a valid weight between 20 and 350 kg.";
    expect(toast.error).toHaveBeenCalledWith(message);
    expect(weightInput).toHaveAttribute("aria-invalid", "true");
    expect(weightInput).toHaveAccessibleDescription(message);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(mockLogBodyMetrics).not.toHaveBeenCalled();
  });

  it("submits valid metrics, shows success toast, closes, and refreshes", async () => {
    const onClose = vi.fn();
    mockLogBodyMetrics.mockResolvedValue({ success: true, logId: "log-1" });

    renderWithIntl(
      <LogMetricsModal
        isOpen
        onClose={onClose}
        defaultWeightKg={72}
        defaultBodyFatPercent={18}
        defaultHeightCm={175}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Weight \(kg\)/i), { target: { value: "71.4" } });
    fireEvent.change(screen.getByLabelText(/Progress Photo URL/i), {
      target: { value: "https://images.unsplash.com/photo-99" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Check-in" }));

    await waitFor(() => {
      expect(mockLogBodyMetrics).toHaveBeenCalledWith({
        weightKg: 71.4,
        bodyFatPercent: 18,
        heightCm: 175,
        progressPhotoUrl: "https://images.unsplash.com/photo-99",
      });
    });

    expect(mockShowToast).toHaveBeenCalledWith({
      message: "Body check-in logged!",
      type: "success",
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it("uploads a picked photo and fills in its public URL", async () => {
    mockSignUpload.mockResolvedValue({
      success: true,
      uploadUrl: "https://storage.example.com/put?sig=1",
      publicUrl: "https://cdn.example.com/profile/u1/photo.webp",
    });
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    renderWithIntl(
      <LogMetricsModal
        isOpen
        onClose={vi.fn()}
        defaultWeightKg={72}
        defaultBodyFatPercent={18}
        defaultHeightCm={175}
      />,
    );

    const photo = new File(["x"], "me.webp", { type: "image/webp" });
    fireEvent.change(screen.getByLabelText("Upload progress photo"), {
      target: { files: [photo] },
    });

    await waitFor(() => {
      expect(screen.getByLabelText(/Progress Photo URL/i)).toHaveValue(
        "https://cdn.example.com/profile/u1/photo.webp",
      );
    });
    expect(mockSignUpload).toHaveBeenCalledWith({ fileName: "me.webp", contentType: "image/webp" });
    expect(fetchMock).toHaveBeenCalledWith("https://storage.example.com/put?sig=1", {
      method: "PUT",
      headers: { "Content-Type": "image/webp" },
      body: photo,
    });
    vi.unstubAllGlobals();
  });

  it("syncs updated default values when reopened and closes on Escape", () => {
    const onClose = vi.fn();
    const { rerender } = renderWithIntl(
      <LogMetricsModal
        isOpen={false}
        onClose={onClose}
        defaultWeightKg={72}
        defaultBodyFatPercent={18}
        defaultHeightCm={175}
      />,
    );

    rerender(
      <LogMetricsModal
        isOpen
        onClose={onClose}
        defaultWeightKg={70.5}
        defaultBodyFatPercent={17.2}
        defaultHeightCm={175}
      />,
    );

    expect(screen.getByLabelText(/Weight \(kg\)/i)).toHaveValue(70.5);
    expect(screen.getByLabelText(/Body Fat \(%\)/i)).toHaveValue(17.2);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
