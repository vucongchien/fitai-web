import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CreatePostResponseSchema,
  GetFeedItemResponseSchema,
  ListCommentsResponseSchema,
} from "../../src/shared/api/gen/contracts/supporting/social/v1/message/social_messages_pb";

const mocks = vi.hoisted(() => ({
  readDraft: vi.fn(),
  writeDraft: vi.fn(),
  removeDraft: vi.fn(),
  rejectDraft: vi.fn(),
  create: vi.fn(),
  post: vi.fn(),
  comments: vi.fn(),
  react: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
  signal: new AbortController().signal,
}));
vi.mock("../../apps/mobile/src/forms/drafts", () => ({
  formDrafts: {
    read: mocks.readDraft,
    write: mocks.writeDraft,
    remove: mocks.removeDraft,
    reject: mocks.rejectDraft,
  },
}));
vi.mock("../../apps/mobile/src/forms/draft-notice", () => ({ DraftNotice: () => null }));
vi.mock("../../apps/mobile/src/auth/provider", () => ({
  useAuth: () => ({ userId: "athlete", sessionKey: "athlete:1", accountSignal: mocks.signal }),
  useClients: () => ({
    social: {
      createPost: mocks.create,
      getFeedItem: mocks.post,
      listComments: mocks.comments,
      reactTarget: mocks.react,
    },
  }),
}));
vi.mock("lucide-react-native", () => ({ Trash2: () => null }));
vi.mock("expo-router", () => ({
  router: { replace: mocks.replace, push: mocks.push },
  useLocalSearchParams: () => ({ postId: "post" }),
}));
vi.mock("../../apps/mobile/src/ui/navigation", () => ({
  IconButton: ({
    label,
    disabled,
    onPress,
  }: {
    label: string;
    disabled?: boolean;
    onPress(): void;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
vi.mock("../../apps/mobile/src/social/post-card", () => ({ PostCard: () => <p>Post content</p> }));
vi.mock("react-native", () => ({
  View: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Alert: { alert: vi.fn() },
  StyleSheet: { create: <T,>(value: T) => value },
}));
vi.mock("../../apps/mobile/src/ui/primitives", () => ({
  Screen: ({ title, children }: { title: string; children: ReactNode }) => (
    <section>
      <h1>{title}</h1>
      {children}
    </section>
  ),
  Body: ({ children }: { children: ReactNode }) => <p>{children}</p>,
  ErrorMessage: ({ children }: { children: ReactNode }) => <p role="alert">{children}</p>,
  Loading: ({ label }: { label: string }) => <p>{label}</p>,
  Action: ({
    title,
    disabled,
    onPress,
  }: {
    title: string;
    disabled?: boolean;
    onPress(): void;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {title}
    </button>
  ),
  Field: ({
    label,
    value,
    editable,
    onChangeText,
  }: {
    label: string;
    value: string;
    editable?: boolean;
    onChangeText(value: string): void;
  }) => (
    <label>
      {label}
      <input
        aria-label={label}
        value={value}
        disabled={editable === false}
        onChange={(event) => onChangeText(event.target.value)}
      />
    </label>
  ),
  styles: {},
}));
vi.mock("../../apps/mobile/src/ui/choice", () => ({
  Choices: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Choice: ({ label, onPress }: { label: string; onPress(): void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
vi.mock("../../apps/mobile/src/ui/list-screen", () => ({
  ListScreen: ({
    title,
    children,
    data,
    renderItem,
  }: {
    title: string;
    children: ReactNode;
    data: unknown[];
    renderItem(value: { item: unknown }): ReactNode;
  }) => (
    <section>
      <h1>{title}</h1>
      {children}
      {data.map((item, index) => (
        <div key={index}>{renderItem({ item })}</div>
      ))}
    </section>
  ),
}));

import ComposeScreen from "../../apps/mobile/src/app/community-compose";
import PostScreen from "../../apps/mobile/src/app/post/[postId]";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.writeDraft.mockResolvedValue(undefined);
  mocks.removeDraft.mockResolvedValue(undefined);
  mocks.rejectDraft.mockResolvedValue(undefined);
  mocks.signal = new AbortController().signal;
  mocks.post.mockResolvedValue(
    create(GetFeedItemResponseSchema, {
      item: { id: "post", userId: "other", authorName: "Member" },
    }),
  );
  mocks.comments.mockResolvedValue(create(ListCommentsResponseSchema));
});
afterEach(cleanup);
function show(child: ReactNode) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
        })
      }
    >
      {child}
    </QueryClientProvider>,
  );
}

describe("mobile social writes", () => {
  it("cancels an in-flight publish and does not navigate after leaving the screen", async () => {
    const pending = Promise.withResolvers<{ item: { id: string; userId: string } }>();
    mocks.create.mockReturnValue(pending.promise);
    const page = show(<ComposeScreen />);
    await waitFor(() => expect(screen.getByLabelText("What's on your mind?")).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText("What's on your mind?"), {
      target: { value: "Keep going" },
    });
    fireEvent.click(screen.getByText("Publish post"));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    const signal = mocks.create.mock.calls[0][1].signal;
    page.unmount();
    expect(signal.aborted).toBe(true);
    await act(async () => pending.resolve({ item: { id: "owned-post", userId: "athlete" } }));
    expect(mocks.replace).not.toHaveBeenCalled();
  });
  it("publishes once and navigates only after an owned post acknowledgment", async () => {
    const result = Promise.withResolvers();
    mocks.create.mockReturnValue(result.promise);
    show(<ComposeScreen />);
    await waitFor(() => expect(screen.getByLabelText("What's on your mind?")).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText("What's on your mind?"), {
      target: { value: "  Training update  " },
    });
    fireEvent.click(screen.getByText("Publish post"));
    fireEvent.click(screen.getByText("Publishing…"));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.replace).not.toHaveBeenCalled();
    await act(async () =>
      result.resolve(create(CreatePostResponseSchema, { item: { id: "post", userId: "athlete" } })),
    );
    expect(mocks.create.mock.calls[0][0]).toEqual({
      caption: "Training update",
      mediaUrls: [],
      visibility: "PUBLIC",
    });
    expect(mocks.replace).toHaveBeenCalledWith({
      pathname: "/post/[postId]",
      params: { postId: "post" },
    });
  });
  it.each([undefined, { id: "foreign", userId: "other" }])(
    "preserves inputs and locks an unconfirmed/foreign acknowledgment",
    async (item) => {
      mocks.create.mockResolvedValue(create(CreatePostResponseSchema, { item }));
      show(<ComposeScreen />);
      await waitFor(() => expect(screen.getByLabelText("What's on your mind?")).not.toBeDisabled());
      fireEvent.change(screen.getByLabelText("What's on your mind?"), {
        target: { value: "Keep this draft" },
      });
      fireEvent.click(screen.getByText("Publish post"));
      await screen.findByText(/response was lost/);
      expect(screen.getByLabelText("What's on your mind?")).toHaveValue("Keep this draft");
      expect(screen.getByText("Publish post")).toBeDisabled();
      expect(mocks.replace).not.toHaveBeenCalled();
    },
  );
  it("does not replay a lost create response", async () => {
    mocks.create.mockRejectedValue(new ConnectError("offline", Code.Unavailable));
    show(<ComposeScreen />);
    await waitFor(() => expect(screen.getByLabelText("What's on your mind?")).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText("What's on your mind?"), { target: { value: "Keep" } });
    fireEvent.click(screen.getByText("Publish post"));
    await screen.findByText(/response was lost/);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.replace).not.toHaveBeenCalled();
  });
  it("ignores a late acknowledgment after account cancellation", async () => {
    const controller = new AbortController();
    mocks.signal = controller.signal;
    const result = Promise.withResolvers();
    mocks.create.mockReturnValue(result.promise);
    show(<ComposeScreen />);
    await waitFor(() => expect(screen.getByLabelText("What's on your mind?")).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText("What's on your mind?"), { target: { value: "Keep" } });
    fireEvent.click(screen.getByText("Publish post"));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    controller.abort();
    expect(mocks.create.mock.calls[0][1].signal.aborted).toBe(true);
    await act(async () =>
      result.resolve(create(CreatePostResponseSchema, { item: { id: "post", userId: "athlete" } })),
    );
    expect(mocks.replace).not.toHaveBeenCalled();
  });
  it("keeps comment text while selecting a reply and after a failed background read", async () => {
    mocks.comments.mockResolvedValue(
      create(ListCommentsResponseSchema, {
        comments: [{ id: "comment", userId: "other", authorName: "Member", content: "Hello" }],
      }),
    );
    show(<PostScreen />);
    fireEvent.change(await screen.findByLabelText("Your comment"), {
      target: { value: "Unsent reply" },
    });
    fireEvent.click(await screen.findByText("Reply to comment"));
    expect(screen.getByLabelText("Your reply")).toHaveValue("Unsent reply");
    mocks.post.mockRejectedValueOnce(new ConnectError("offline", Code.Unavailable));
    fireEvent.click(screen.getByText("Reload post & discard unsent comment"));
    await screen.findByText("Retry post");
    fireEvent.click(screen.getByText("Retry post"));
    expect(await screen.findByLabelText("Your reply")).toHaveValue("Unsent reply");
  });
  it("does not accept a false reaction result as a successful toggle", async () => {
    mocks.react.mockResolvedValue({ success: false });
    show(<PostScreen />);
    fireEvent.click(await screen.findByText("like"));
    await waitFor(() => expect(screen.getByText("like")).toBeDisabled());
    expect(mocks.react).toHaveBeenCalledTimes(1);
  });
});
