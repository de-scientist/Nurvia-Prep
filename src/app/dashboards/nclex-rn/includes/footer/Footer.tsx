"use client";

import React, { useEffect, useState } from "react";
import { useLeftSidebar } from "@/lib/contexts/panel/layout/includes/sidebar/LeftSidebarContext";
import { useRightSidebar } from "@/lib/contexts/panel/layout/includes/sidebar/RightSidebarContext";
import { SiteFooter } from "@/components/layout/SiteFooter";

export default function Footer() {
  const leftSidebar = useLeftSidebar();
  const rightSidebar = useRightSidebar();
  const [isClient, setIsClient] = useState(false);

  useEffect(() => setIsClient(true), []);

  const getSidebarWidth = (sidebar: { isClosed: boolean; isOpened: boolean }) => {
    if (!isClient) return 0;
    if (sidebar.isClosed) return 0;
    if (sidebar.isOpened) return 256;
    return 80;
  };

  const leftWidth = getSidebarWidth(leftSidebar);
  const rightWidth = getSidebarWidth(rightSidebar);

  return (
    <div
      className="transition-all duration-300 ease-in-out"
      style={{
        marginLeft: leftWidth,
        marginRight: rightWidth,
        width: `calc(100% - ${leftWidth + rightWidth}px)`,
      }}
    >
      <SiteFooter copyrightText="© 2026 QuizNurse. All rights reserved. Professional Nursing Examination Preparation." />
    </div>
  );
}
