import { Code, ConnectError } from "@connectrpc/connect";
import { File, UploadType } from "expo-file-system";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";

import { useAccountWrite } from "../api/use-account-write";
import { useClients } from "../auth/provider";
import { Action, Body, ErrorMessage } from "../ui/primitives";

export function imageUrl(input: string) {
  const url = new URL(input);
  if (url.protocol !== "https:" || url.username || url.password || url.hash)
    throw new ConnectError("The server returned an invalid image URL.", Code.InvalidArgument);
  return url.href;
}

export function ImageUpload({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  disabled: boolean;
}) {
  const clients = useClients();
  const write = useAccountWrite();
  const [picked, setPicked] = useState("");
  function choose() {
    void write.run(
      async (signal) => {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          quality: 0.8,
          exif: false,
          base64: false,
        });
        if (result.canceled || signal?.aborted) return;
        const asset = result.assets[0];
        if (!asset) return;
        const file = new File(asset.uri);
        const contentType = asset.mimeType || file.type;
        if (
          !["image/jpeg", "image/png", "image/webp"].includes(contentType) ||
          !file.exists ||
          file.size < 1 ||
          file.size > 5 * 1024 * 1024
        )
          throw new ConnectError(
            "Choose a JPEG, PNG or WebP image smaller than 5 MB.",
            Code.InvalidArgument,
          );
        setPicked(asset.uri);
        const signed = await clients.profile.createProfileImageUpload(
          { fileName: asset.fileName || file.name, contentType },
          { signal },
        );
        const uploadUrl = imageUrl(signed.uploadUrl);
        const publicUrl = imageUrl(signed.publicUrl);
        if (signal?.aborted) return;
        try {
          const response = await file.upload(uploadUrl, {
            httpMethod: "PUT",
            uploadType: UploadType.BINARY_CONTENT,
            headers: { "Content-Type": contentType },
            signal,
            sessionType: "foreground",
          });
          if (response.status < 200 || response.status >= 300) throw new Error("Upload rejected");
        } catch {
          throw new ConnectError(
            "The image upload could not be confirmed. No profile or measurement was changed.",
            Code.Unavailable,
          );
        }
        return publicUrl;
      },
      (url) => {
        if (url) {
          setPicked("");
          onChange(url);
        }
      },
    );
  }
  return (
    <>
      {picked || value ? (
        <Image
          source={{ uri: picked || value }}
          style={{ width: 180, height: 180, borderRadius: 16 }}
          contentFit="cover"
          cachePolicy="none"
        />
      ) : null}
      <Action
        title={write.pending ? "Uploading image…" : label}
        variant="secondary"
        disabled={disabled || write.locked}
        onPress={choose}
      />
      {value ? (
        <>
          <Body>Image uploaded. Save the form to attach it.</Body>
          <Action
            title="Remove selected image"
            variant="secondary"
            disabled={disabled || write.pending}
            onPress={() => {
              setPicked("");
              onChange("");
            }}
          />
        </>
      ) : null}
      {write.error ? <ErrorMessage>{write.error}</ErrorMessage> : null}
    </>
  );
}
