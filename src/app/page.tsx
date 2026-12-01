import content from "@content/experience.json";
import { Notice } from "@/components/Notice";

export default function HomePage() {
  return <Notice title={content.home.title} text={content.home.text} />;
}
