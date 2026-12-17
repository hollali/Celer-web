import type { ReactNode } from "react";
import UserSync from "@/components/user-sync";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <UserSync />
      {children}
    </>
  );
}
