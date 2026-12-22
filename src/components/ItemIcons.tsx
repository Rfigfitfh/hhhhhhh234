import React from 'react';
import { InteractPrompt, ItemType } from '../game/types';

export const HollowHouseCrest: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path
      d="M32 6L8 26V56H56V26L32 6Z"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M16 27L32 14L48 27"
      stroke="currentColor"
      strokeWidth="1.2"
      opacity="0.45"
    />
    <circle cx="32" cy="34" r="6" stroke="currentColor" strokeWidth="2" />
    <path
      d="M29.2 39.2L27.5 50H36.5L34.8 39.2"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

export const ItemSvgIcon: React.FC<{ item: ItemType; className?: string }> = ({
  item,
  className = 'w-6 h-6',
}) => {
  switch (item) {
    case 'crowbar':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M6 19L15.5 7.5C16.8 6 19 6 19.5 7.8C19.8 9 18.8 10.2 17.6 10"
            stroke="#c24c3e"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path d="M5 20L7.5 17.5" stroke="#d9dee3" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'fuse':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect
            x="9"
            y="4"
            width="6"
            height="16"
            rx="1.5"
            fill="#1f3142"
            stroke="#d4af64"
            strokeWidth="1.7"
          />
          <path d="M9 7.5H15M9 16.5H15" stroke="#d4af64" strokeWidth="1.8" />
          <path d="M12 8.5V15.5" stroke="#ffaa4c" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'spark_plug':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3V7M9 7H15V13H9V7ZM10 13H14V18H10V13ZM12 18V21"
            stroke="#e4e2da"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'railway_lever':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M7 19H17M12 19L16 6" stroke="#cbd2d9" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="16.5" cy="5.5" r="2.2" fill="#a82e29" stroke="#e5c17d" strokeWidth="1.2" />
        </svg>
      );
    case 'tranquilizer_gun':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 11H19V13.5H12L10 18H7L8.5 13.5H4V11Z"
            fill="#7a8999"
            stroke="#e2e8f0"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M13 9H18" stroke="#45e6ff" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'dart':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M6 18L16 8M16 8L19 5M6 18L4 16M6 18L8 20"
            stroke="#45d3e6"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'bolt_cutters':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 19L11 11M19 19L13 11" stroke="#c8463a" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M9.5 9L12 5L14.5 9"
            stroke="#d5dce3"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="11" r="1.4" fill="#d5dce3" />
        </svg>
      );
    case 'gasoline_can':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M6 8L10 5H17V19H6V8Z"
            fill="#8d241f"
            stroke="#e8b85c"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M6 8L4 6M10 8H14" stroke="#e8b85c" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M9 11L14 16M14 11L9 16" stroke="#f0c86e" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'bandage':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect
            x="4"
            y="8"
            width="16"
            height="8"
            rx="2"
            fill="#e8e2d8"
            stroke="#b9b0a3"
            strokeWidth="1.5"
          />
          <path d="M12 9.5V14.5M9.5 12H14.5" stroke="#c03939" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'glass_bottle':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M10 3H14V6.5L16.5 9.5V19.5C16.5 20.3 15.8 21 15 21H9C8.2 21 7.5 20.3 7.5 19.5V9.5L10 6.5V3Z"
            fill="#1f4e37"
            stroke="#78c99a"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M10 12.5H14" stroke="#d9f2e3" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'brick':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 10L9 6H20V14L15 18H4V10Z"
            fill="#8b3428"
            stroke="#d8826e"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M4 10H15V18M15 10L20 6" stroke="#d8826e" strokeWidth="1.3" />
        </svg>
      );
    case 'tin_can':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect
            x="7"
            y="5"
            width="10"
            height="14"
            rx="1.5"
            fill="#6c757d"
            stroke="#cfd6dc"
            strokeWidth="1.6"
          />
          <path d="M7 9.5H17M7 14.5H17" stroke="#b9c2ca" strokeWidth="1.4" />
        </svg>
      );
    case 'medkit':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="7" width="16" height="12" rx="2" fill="#e8e3da" stroke="#b9b0a3" strokeWidth="1.5" />
          <path d="M9 7V5.5C9 4.7 9.7 4 10.5 4H13.5C14.3 4 15 4.7 15 5.5V7" stroke="#9ea6b0" strokeWidth="1.5" />
          <path d="M12 10V16M9 13H15" stroke="#c03939" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'adrenaline_shot':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M16 4L20 8M18 6L15 9M7 17L4 20" stroke="#cbd5e1" strokeWidth="1.8" strokeLinecap="round" />
          <rect
            x="9"
            y="8"
            width="7"
            height="10"
            rx="1.5"
            transform="rotate(45 9 8)"
            fill="#286634"
            stroke="#7ce880"
            strokeWidth="1.6"
          />
        </svg>
      );
    case 'ghost_teddy':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="7.5" cy="6.8" r="2.3" fill="#8b684e" stroke="#cdb092" strokeWidth="1.2" />
          <circle cx="16.5" cy="6.8" r="2.3" fill="#8b684e" stroke="#cdb092" strokeWidth="1.2" />
          <circle cx="12" cy="10.2" r="4.2" fill="#9a7457" stroke="#d4b898" strokeWidth="1.2" />
          <ellipse cx="12" cy="17.2" rx="4.6" ry="4" fill="#8b684e" stroke="#cdb092" strokeWidth="1.2" />
          <ellipse cx="12" cy="17.5" rx="2.4" ry="2.2" fill="#ceb396" />
          <circle cx="10.5" cy="9.4" r="0.8" fill="#14181e" />
          <circle cx="13.5" cy="9.4" r="0.8" fill="#14181e" />
          <path d="M9.5 13.7H14.5" stroke="#62b7c7" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'master_key':
    case 'start_room_key':
    case 'gun_cabinet_key':
    case 'basement_secret_key':
    case 'skeleton_key':
    case 'rusty_key': {
      const color =
        item === 'master_key'
          ? '#e0b861'
          : item === 'start_room_key'
            ? '#f0c97a'
            : item === 'gun_cabinet_key'
              ? '#64d2ff'
              : item === 'basement_secret_key'
                ? '#64d898'
                : item === 'skeleton_key'
                  ? '#e4dfd3'
                  : '#b96b45';
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="7.5" cy="14.5" r="3.8" stroke={color} strokeWidth="2" />
          <path
            d="M10.5 12L19 5.5M16.5 7.5L18.5 9.5M14 9.5L15.8 11.3"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    }
  }
};

export const PromptSvgIcon: React.FC<{
  icon: InteractPrompt['icon'];
  className?: string;
}> = ({ icon, className = 'w-5 h-5' }) => {
  switch (icon) {
    case 'hand':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3V11M9 5.5V11M15 5.5V11M6.5 10.5V14.5C6.5 17.8 9 20 12 20C15 20 17.5 17.8 17.5 14.5V8.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'lock':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect
            x="5"
            y="10.5"
            width="14"
            height="10"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M8 10.5V7.5C8 5.3 9.8 3.5 12 3.5C14.2 3.5 16 5.3 16 7.5V10.5"
            stroke="currentColor"
            strokeWidth="1.8"
          />
        </svg>
      );
    case 'eye':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M2.5 12C4.8 7.5 8.2 5.5 12 5.5C15.8 5.5 19.2 7.5 21.5 12C19.2 16.5 15.8 18.5 12 18.5C8.2 18.5 4.8 16.5 2.5 12Z"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <circle cx="12" cy="12" r="2.8" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'tool':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'shoot':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 2V6M12 18V22M2 12H6M18 12H22" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'exit':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
};
