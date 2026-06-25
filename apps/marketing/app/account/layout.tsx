import { Metadata } from "next";

export const metadata: Metadata = {
  alternates: {
    canonical: "/account",
  },
};

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
