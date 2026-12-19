import { useTranslations } from "next-intl";

import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";
import { InfoHint } from "@/shared/ui/info-hint";

const OTHER_GROUPS = ["pullUpBar", "plyoBox", "strongman", "misc", "stretch"] as const;

/** Examples for equipment whose label alone is unclear; null for the rest. */
export function EquipmentHint({ equipment }: { equipment: Equipment }) {
  const t = useTranslations("common.equipmentHint");
  if (equipment !== Equipment.OTHER) {
    return null;
  }
  return (
    <InfoHint label={t("otherLabel")}>
      <strong>{t("otherTitle")}</strong>
      {OTHER_GROUPS.map((group) => (
        <span key={group}>{t(`otherGroups.${group}`)}</span>
      ))}
    </InfoHint>
  );
}
