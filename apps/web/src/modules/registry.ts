import {
  Archive,
  BadgePercent,
  BarChart3,
  CalendarDays,
  HandCoins,
  Handshake,
  History,
  LayoutDashboard,
  ScrollText,
  Flame,
  Leaf,
  Package,
  Plug,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Ticket,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/**
 * Registro único dos módulos. Menu, rotas "em breve" e ordem vêm daqui.
 * Para ligar um módulo novo: crie `src/app/(app)/<slug>/page.tsx` e mude `pronto` para true.
 */
export interface Modulo {
  slug: string;
  label: string;
  icon: LucideIcon;
  fase: number;
  pronto: boolean;
  resumo: string;
}

export const MODULOS: Modulo[] = [
  { slug: "", label: "Painel", icon: LayoutDashboard, fase: 5, pronto: true, resumo: "Visão geral, atrasos e alertas" },
  { slug: "produtos", label: "Produtos", icon: Package, fase: 1, pronto: true, resumo: "Catálogo, lotes e níveis de estoque" },
  { slug: "menu", label: "Menu", icon: ScrollText, fase: 1, pronto: true, resumo: "Cardápio com faixas, estilos e imagem para compartilhar" },
  { slug: "pessoas", label: "Pessoas", icon: Users, fase: 2, pronto: true, resumo: "Clientes, conquistas, brindes e entrega" },
  { slug: "indicacoes", label: "Indicações", icon: Handshake, fase: 2, pronto: true, resumo: "Ranking de quem indica e bônus" },
  { slug: "vendas", label: "Vendas", icon: ShoppingCart, fase: 3, pronto: true, resumo: "Saídas, descontos e lucro" },
  { slug: "consumo", label: "Consumo", icon: Flame, fase: 3, pronto: true, resumo: "O que você mesmo usou do estoque" },
  { slug: "entregas", label: "Entregas", icon: Truck, fase: 3, pronto: true, resumo: "Retiradas, entregas e pagamento de entregadores" },
  { slug: "cupons", label: "Cupons", icon: Ticket, fase: 3, pronto: true, resumo: "Cupons de desconto da semana" },
  { slug: "promocoes", label: "Promoções", icon: BadgePercent, fase: 12, pronto: true, resumo: "Descontos automáticos com agenda, público e limites" },
  { slug: "contas", label: "Contas", icon: HandCoins, fase: 4, pronto: true, resumo: "A pagar e a receber, fiado, parcelas" },
  { slug: "relatorios", label: "Relatórios", icon: BarChart3, fase: 8, pronto: true, resumo: "Períodos, rankings e previsão" },
  { slug: "calendario", label: "Calendário", icon: CalendarDays, fase: 6, pronto: true, resumo: "Vencimentos, entregas, aniversários e lembretes" },
  { slug: "financas", label: "Finanças", icon: Wallet, fase: 9, pronto: true, resumo: "Carteiras, gastos, orçamento e balanço" },
  { slug: "cultivo", label: "Cultivo", icon: Leaf, fase: 10, pronto: true, resumo: "Plantas, diário, medições e desenho do espaço" },
  { slug: "tomadas", label: "Tomadas", icon: Plug, fase: 11, pronto: true, resumo: "Liga e desliga das tomadas inteligentes (Smart Life/Tuya)" },
  { slug: "arquivo", label: "Arquivo", icon: Archive, fase: 1, pronto: true, resumo: "Vendas pela metade e tudo que foi arquivado, para continuar ou desarquivar" },
  { slug: "exclusoes", label: "Exclusões", icon: History, fase: 1, pronto: true, resumo: "Histórico de exclusões e restauração" },
  { slug: "seguranca", label: "Segurança", icon: ShieldCheck, fase: 7, pronto: true, resumo: "Celular principal, QR para outros aparelhos e senha rápida" },
  { slug: "configuracoes", label: "Ajustes", icon: Settings, fase: 7, pronto: true, resumo: "Aparência, avisos, armazenamento, backup e conta" },
];

export const href = (m: Modulo) => `/${m.slug}`;
