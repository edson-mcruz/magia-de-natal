import { hostname, networkInterfaces } from "node:os";
import type { NextConfig } from "next";

/**
 * Endereços desta máquina na rede local. Em `npm run dev`, o Next.js bloqueia
 * acessos que não venham de localhost, e a página abre no celular sem responder
 * aos toques. Não tem efeito em produção.
 */
function localAddresses(): string[] {
  const addresses = Object.values(networkInterfaces())
    .flatMap((list) => list ?? [])
    .filter(({ family, internal }) => family === "IPv4" && !internal)
    .map(({ address }) => address);
  return [...addresses, hostname()];
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  agentRules: false, // não gera AGENTS.md automaticamente no `next dev`
  allowedDevOrigins: localAddresses(),
};

export default nextConfig;
