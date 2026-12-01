import * as React from "react";

export const DEFAULT_BRAND_PRIMARY = "#0F766E";

export interface IconsaxProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
  "aria-hidden"?: boolean;
}

function SvgIcon({
  size = 22,
  className,
  strokeWidth = 1.75,
  children,
}: IconsaxProps & { children?: React.ReactNode }) {
  return React.createElement(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      className,
      "aria-hidden": true,
    },
    children,
  );
}

export const IconsaxHome2 = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("path", {
      d: "M9.02 2.84 3.63 7.04c-.9.7-1.63 2.19-1.63 3.32v7.41c0 2.32 1.89 4.22 4.21 4.22h11.58c2.32 0 4.21-1.9 4.21-4.21V10.5c0-1.21-.81-2.76-1.8-3.45l-6.18-4.33c-1.4-.98-3.65-.93-5 .12Z",
    }),
    React.createElement("path", { d: "M12 17.99v-3" }),
  );

export const IconsaxPeople = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("path", { d: "M18 7.16a2.5 2.5 0 1 0-.12 0h.12Z" }),
    React.createElement("path", { d: "M16.97 14.44c1.37.91 3.62.91 4.98 0 .91-.61.91-1.6 0-2.21-1.36-.91-3.61-.91-4.98 0" }),
    React.createElement("path", { d: "M5.97 7.16a2.5 2.5 0 1 1 .12 0h-.12Z" }),
    React.createElement("path", { d: "M7 14.44c-1.37.91-3.62.91-4.98 0-.91-.61-.91-1.6 0-2.21 1.36-.91 3.61-.91 4.98 0" }),
    React.createElement("path", { d: "M12 14.63a2.75 2.75 0 1 0-.13 0h.13Z" }),
    React.createElement("path", { d: "M9.09 17.78c-1.41.94-1.41 2.48 0 3.42 1.6 1.07 4.22 1.07 5.82 0 1.41-.94 1.41-2.48 0-3.42-1.59-1.06-4.21-1.06-5.82 0Z" }),
  );

export const IconsaxCalendarTick = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("path", { d: "M8 2v3M16 2v3M3.5 9.09h17" }),
    React.createElement("path", { d: "M21 8.5V17c0 3-1.5 5-5 5H8c-3.5 0-5-2-5-5V8.5c0-3 1.5-5 5-5h8c3.5 0 5 2 5 5Z" }),
    React.createElement("path", { d: "m9.25 14.75 1.75 1.75 3.75-3.75" }),
  );

export const IconsaxWallet3 = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("path", { d: "M13 9H7M22 10.97v2.06c0 .55-.44 1-1 1.02h-1.96c-1.08 0-2.07-.79-2.16-1.87-.06-.63.18-1.22.6-1.63.37-.38.88-.6 1.44-.6H21c.56.02 1 .47 1 1.02Z" }),
    React.createElement("path", { d: "M17.48 10.55c-.42.41-.66 1-.6 1.63.09 1.08 1.08 1.87 2.16 1.87H21v1.45c0 3-2 5-5 5H7c-3 0-5-2-5-5v-7c0-2.72 1.64-4.62 4.19-4.94.26-.04.53-.06.81-.06h9c.26 0 .51.01.75.05C19.33 3.85 21 5.76 21 8.5v1.45h-2.08c-.56 0-1.07.22-1.44.6Z" }),
  );

export const IconsaxCategory = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("rect", { x: 3, y: 3, width: 7.5, height: 7.5, rx: 2 }),
    React.createElement("rect", { x: 13.5, y: 3, width: 7.5, height: 7.5, rx: 2 }),
    React.createElement("rect", { x: 3, y: 13.5, width: 7.5, height: 7.5, rx: 2 }),
    React.createElement("rect", { x: 13.5, y: 13.5, width: 7.5, height: 7.5, rx: 2 }),
  );

export const IconsaxShieldTick = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("path", { d: "M10.49 2.23 5.5 4.11c-1.15.43-2.09 1.79-2.09 3.01v7.43c0 1.18.78 2.73 1.73 3.44l4.3 3.21c1.41 1.06 3.73 1.06 5.14 0l4.3-3.21c.95-.71 1.73-2.26 1.73-3.44V7.12c0-1.23-.94-2.59-2.09-3.02l-4.99-1.87c-.85-.31-2.21-.31-3.04 0Z" }),
    React.createElement("path", { d: "m9.05 11.87 1.61 1.61 4.3-4.3" }),
  );

export const IconsaxMessageText = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("path", { d: "M8.5 19H8c-4 0-6-1-6-6V8c0-4 2-6 6-6h8c4 0 6 2 6 6v5c0 4-2 6-6 6h-.5c-.31 0-.61.15-.8.4l-1.5 2c-.66.88-1.74.88-2.4 0l-1.5-2c-.16-.22-.53-.4-.8-.4Z" }),
    React.createElement("path", { d: "M7 8h10M7 13h6" }),
  );

export const IconsaxNotification = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("path", { d: "M12.02 2.91c-3.31 0-6 2.69-6 6v2.89c0 .61-.26 1.54-.57 2.06L4.3 15.77c-.71 1.18-.22 2.49 1.08 2.93 4.31 1.44 8.96 1.44 13.27 0 1.21-.4 1.74-1.83 1.08-2.93l-1.15-1.91c-.3-.52-.56-1.45-.56-2.06V8.91c0-3.3-2.7-6-6-6Z" }),
    React.createElement("path", { d: "M15.02 19.06c0 1.65-1.35 3-3 3-.82 0-1.58-.34-2.12-.88a3 3 0 0 1-.88-2.12" }),
  );

export const IconsaxProfileCircle = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("circle", { cx: 12, cy: 12, r: 9.5 }),
    React.createElement("circle", { cx: 12, cy: 9.5, r: 3 }),
    React.createElement("path", { d: "M6.5 18.8c1.4-2 3.3-3.1 5.5-3.1s4.1 1.1 5.5 3.1" }),
  );

export const IconsaxBuilding = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("path", { d: "M2 22h20M4 22V6c0-2 1-3 3-3h10c2 0 3 1 3 3v16" }),
    React.createElement("path", { d: "M9 22v-4h6v4M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2" }),
  );

export const IconsaxLocation = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("circle", { cx: 12, cy: 10.3, r: 3.1 }),
    React.createElement("path", { d: "M3.62 8.49c1.97-8.66 14.8-8.65 16.76.01 1.15 5.08-2.01 9.38-4.78 12.04a5.19 5.19 0 0 1-7.21 0c-2.76-2.66-5.92-6.97-4.77-12.05Z" }),
  );

export const IconsaxLock1 = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("path", { d: "M6 10V8c0-3.31 1-6 6-6s6 2.69 6 6v2" }),
    React.createElement("rect", { x: 2.5, y: 10, width: 19, height: 12, rx: 4 }),
    React.createElement("circle", { cx: 12, cy: 16, r: 2 }),
  );

export const IconsaxLogout = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("path", { d: "M15 4h3a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-3" }),
    React.createElement("path", { d: "M10 17l5-5-5-5M15 12H3" }),
  );

export const IconsaxSetting2 = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("circle", { cx: 12, cy: 12, r: 3 }),
    React.createElement("path", {
      d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z",
    }),
  );

export const IconsaxWarning2 = (props: IconsaxProps) =>
  React.createElement(
    SvgIcon,
    props,
    React.createElement("path", { d: "M12 9v5M12 17.5h.01" }),
    React.createElement("path", { d: "M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" }),
  );
