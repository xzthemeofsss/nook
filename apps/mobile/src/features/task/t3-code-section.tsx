import * as Clipboard from "expo-clipboard";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Bot, Copy, ExternalLink, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { T3CodeIcon } from "@/components/nook-icons";
import { ConfirmDialog, OptionSheet } from "@/components/sheet";
import { T3StatusPill } from "@/components/t3-status-pill";
import { Txt } from "@/components/text";
import { useToast } from "@/components/toast";
import { IconButton, Touch } from "@/components/ui";
import { api } from "@/lib/api/endpoints";
import type {
  T3CodeConnection,
  T3CodeTaskLink,
  T3ThreadStatus,
} from "@/lib/api/types";
import { useAction } from "@/lib/query";
import {
  classifyT3ThreadUrl,
  formatT3LinkMeta,
  QUICK_T3_STATUSES,
} from "@/lib/t3-code";
import { useWorkspaceCapabilities } from "@/lib/use-workspace-capabilities";
import { useColors } from "@/theme";

import { SectionTitle } from "./sections";

export function T3CodeSection({
  taskId,
  links,
  connection,
  workspaceId,
}: {
  taskId: string;
  links: T3CodeTaskLink[];
  connection: T3CodeConnection | null;
  workspaceId?: string | null;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const toast = useToast();
  const { run } = useAction();
  const { data: capabilities } = useWorkspaceCapabilities(workspaceId ?? "");
  const canEdit = capabilities?.updateTasks === true;
  const [statusTarget, setStatusTarget] = useState<T3CodeTaskLink | null>(null);
  const [unlinkTarget, setUnlinkTarget] = useState<T3CodeTaskLink | null>(null);

  if (!connection && links.length === 0) return null;

  const openThread = async (link: T3CodeTaskLink) => {
    const kind = classifyT3ThreadUrl(link.t3ThreadUrl);
    if (kind === "web") {
      await WebBrowser.openBrowserAsync(link.t3ThreadUrl).catch(() =>
        toast.show(t("mobile:taskDetail.links.openFailed"), "error"),
      );
      return;
    }
    if (kind === "native") {
      const canOpen = await Linking.canOpenURL(link.t3ThreadUrl).catch(
        () => false,
      );
      if (canOpen) {
        await Linking.openURL(link.t3ThreadUrl).catch(() =>
          toast.show(t("mobile:taskDetail.links.openFailed"), "error"),
        );
        return;
      }
      await Clipboard.setStringAsync(link.t3ThreadUrl);
      toast.show(t("mobile:taskDetail.t3Code.desktopLinkCopied"), "success");
      return;
    }
    toast.show(t("mobile:taskDetail.links.openFailed"), "error");
  };

  const copyThreadLink = async (link: T3CodeTaskLink) => {
    await Clipboard.setStringAsync(link.t3ThreadUrl);
    toast.show(t("mobile:taskDetail.t3Code.threadLinkCopied"), "success");
  };

  const statusOptions = statusTarget
    ? QUICK_T3_STATUSES.includes(statusTarget.t3Status)
      ? QUICK_T3_STATUSES
      : ([statusTarget.t3Status, ...QUICK_T3_STATUSES] as const)
    : QUICK_T3_STATUSES;

  return (
    <View style={{ gap: 6 }}>
      <SectionTitle
        title={t("mobile:taskDetail.t3Code.title")}
        count={links.length ? String(links.length) : undefined}
        trailing={<T3CodeIcon size={15} color={c.muted} />}
      />
      {links.length ? (
        <View style={{ gap: 8 }}>
          {links.map((link) => {
            const meta = formatT3LinkMeta(link);
            const title = link.t3ThreadTitle || link.t3ThreadId;
            return (
              <View
                key={link.id}
                style={{
                  gap: 8,
                  padding: 12,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: c.hairline,
                  backgroundColor: c.ground,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Touch
                    onPress={() => void openThread(link)}
                    accessibilityLabel={t(
                      "mobile:taskDetail.t3Code.openThread",
                    )}
                    style={{
                      flex: 1,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Txt
                      variant="bodySm"
                      weight="medium"
                      numberOfLines={1}
                      style={{ flexShrink: 1 }}
                    >
                      {title}
                    </Txt>
                    <ExternalLink size={12} color={c.faint} strokeWidth={2} />
                  </Touch>
                  <IconButton
                    label={t("mobile:taskDetail.t3Code.copyThreadLink")}
                    size={28}
                    onPress={() => void copyThreadLink(link)}
                  >
                    <Copy size={13} color={c.muted} strokeWidth={2} />
                  </IconButton>
                  {canEdit ? (
                    <IconButton
                      label={t("mobile:taskDetail.t3Code.unlink")}
                      size={28}
                      onPress={() => setUnlinkTarget(link)}
                    >
                      <X size={14} color={c.faint} strokeWidth={2} />
                    </IconButton>
                  ) : null}
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  <T3StatusPill
                    status={link.t3Status}
                    onPress={canEdit ? () => setStatusTarget(link) : undefined}
                  />
                  {meta ? (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                        flexShrink: 1,
                      }}
                    >
                      <Bot size={12} color={c.muted} strokeWidth={2} />
                      <Txt
                        variant="caption"
                        tone="muted"
                        numberOfLines={1}
                        style={{ flexShrink: 1 }}
                      >
                        {meta}
                      </Txt>
                    </View>
                  ) : null}
                </View>

                {link.statusSummary ? (
                  <Txt
                    variant="caption"
                    tone="muted"
                    numberOfLines={2}
                    style={{ lineHeight: 17 }}
                  >
                    {link.statusSummary}
                  </Txt>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : (
        <Txt variant="meta" tone="faint">
          {t("mobile:taskDetail.t3Code.empty")}
        </Txt>
      )}

      <OptionSheet
        visible={!!statusTarget}
        onClose={() => setStatusTarget(null)}
        title={t("mobile:taskDetail.t3Code.changeStatus")}
        selected={statusTarget?.t3Status}
        options={statusOptions.map((status) => ({
          value: status as T3ThreadStatus,
          label: t(`mobile:taskDetail.t3Code.statuses.${status}`),
        }))}
        onSelect={async (nextStatus) => {
          if (!statusTarget || nextStatus === statusTarget.t3Status) return;
          const res = await run(() =>
            api.updateTaskT3CodeLink(taskId, statusTarget.id, {
              t3Status: nextStatus,
              syncTaskStatus: connection?.autoSyncStatus ?? true,
            }),
          );
          if (res?.taskStatusSyncedTo) {
            toast.show(
              t("mobile:taskDetail.t3Code.statusSynced", {
                status: res.taskStatusSyncedTo,
              }),
              "success",
            );
          } else if (res) {
            toast.show(t("mobile:taskDetail.t3Code.statusUpdated"), "success");
          }
        }}
      />

      <ConfirmDialog
        visible={!!unlinkTarget}
        title={t("mobile:taskDetail.t3Code.unlinkTitle")}
        message={t("mobile:taskDetail.t3Code.unlinkMessage", {
          thread: unlinkTarget?.t3ThreadTitle ?? unlinkTarget?.t3ThreadId ?? "",
        })}
        confirmLabel={t("mobile:taskDetail.t3Code.unlinkConfirm")}
        onClose={() => setUnlinkTarget(null)}
        onConfirm={() =>
          unlinkTarget &&
          run(() => api.deleteTaskT3CodeLink(taskId, unlinkTarget.id), {
            success: t("mobile:taskDetail.t3Code.unlinked"),
          })
        }
      />
    </View>
  );
}
