import content from "@content/experience.json";
import { Notice } from "@/components/Notice";

export default function NotFound() {
  return <Notice title={content.notFound.title} text={content.notFound.text} />;
}
