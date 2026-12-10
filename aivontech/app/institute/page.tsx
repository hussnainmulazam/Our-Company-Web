import type { Metadata } from "next";
import { InstituteHomeView } from "@/components/institute/InstituteHomeView";
import { buildInstituteMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...buildInstituteMetadata({
    title: "Home",
    description:
      "AivonTech Institute offers hands-on AI engineering, full-stack web development, cloud DevOps, and cybersecurity programs.",
    path: "/institute",
  }),
  title: {
    absolute: "AivonTech Institute | Practical AI & Software Engineering Academy",
  },
};

export default function InstituteHomePage() {
  return <InstituteHomeView />;
}
