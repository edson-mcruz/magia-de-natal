import { notFound } from "next/navigation";
import { Experience } from "@/components/Experience";
import { selectPredictions } from "@/lib/predictions";
import { findRecipient, loadRecipients } from "@/lib/recipients";

type Props = { params: Promise<{ id: string }> };

// Cada destinatário vira uma página estática no build. A lista completa nunca
// chega ao navegador e qualquer outro endereço responde 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return loadRecipients().recipients.map(({ id }) => ({ id }));
}

export default async function RecipientPage({ params }: Props) {
  const { id } = await params;
  const recipient = findRecipient(id);
  if (!recipient) notFound();

  return <Experience name={recipient.name} predictions={selectPredictions(recipient.id)} />;
}
