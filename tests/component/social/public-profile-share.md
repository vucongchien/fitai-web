# Public profile share scenarios

- Clicking **Share Profile** from `/profile` calls `navigator.share` with the sharer's public profile URL (`/community/users/<userId>`) instead of `/profile`.
- When `navigator.share` is unavailable, clicking **Share Profile** copies the public profile URL to the clipboard and shows a confirmation toast.
- When the user cancels the native share sheet (`AbortError`), the clipboard fallback is not triggered.
