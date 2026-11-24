"use client";

import { useTranslation } from "../../../i18n/useTranslation";

interface Props {
  value: string;
  onChange: (slot: string) => void;
}

const SLOTS = ["ALL", "BODY", "HEAD", "HAIR", "SHIRT", "LEGS", "SHOES"];
// Antes se mostraba el nombre interno ("BODY", "HAIR") y el activo en verde.
const SLOT_KEYS: Record<string, string> = {
  ALL: "commerce.slotAll",
  BODY: "commerce.slotBody",
  HEAD: "commerce.slotHead",
  HAIR: "commerce.slotHair",
  SHIRT: "commerce.slotShirt",
  LEGS: "commerce.slotLegs",
  SHOES: "commerce.slotShoes",
};

export default function AvatarSlotFilter({ value, onChange }: Props) {
  const t = useTranslation();
  return (
    <div className="slots">
      {SLOTS.map((slot) => (
        <button
          key={slot}
          className={value === slot ? "active" : ""}
          onClick={() => onChange(slot)}
          aria-pressed={value === slot}
        >
          {t(SLOT_KEYS[slot] ?? slot)}
        </button>
      ))}

      <style jsx>{`
        .slots {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-bottom: 10px;
        }

        button {
          border: none;
          border-radius: 999px;
          padding: 6px 12px;
          cursor: pointer;
          background: rgba(255, 255, 255, 0.08);
          color: rgba(255, 255, 255, 0.8);
          font-weight: 600;
        }

        .active {
          background: #facc15;
          color: #111827;
        }
      `}</style>
    </div>
  );
}
