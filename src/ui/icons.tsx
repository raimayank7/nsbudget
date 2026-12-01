/* A neutral icon for every group and account type. */
import {
  ArrowRightLeft, Award, Baby, Banknote, Bitcoin, BookOpen, Briefcase, Building2, Bus, Car, ChartLine, ChartPie, CircleHelp, Clapperboard, Coins, CreditCard, Droplets, Dumbbell,
  FileText, Flame, Fuel, Gamepad2, Gavel, Gem, Gift, Globe, GraduationCap, Hammer, HandCoins, HandHeart, Heart, House, KeyRound, Landmark, Leaf, Lightbulb, Monitor, Music, PartyPopper,
  PawPrint, Phone, PiggyBank, Plane, Printer, Receipt, Recycle, Scale, Shield, Shirt, ShoppingBag, ShoppingCart, Smartphone, Sprout, Stamp, Star, Stethoscope, Store, Sun, Sunset, Target,
  TrainFront, TriangleAlert, Trophy, Truck, Tv, Umbrella, Users, Utensils, Wallet, Wheat, Wifi, Wine, Wrench, Zap, type LucideIcon,
} from 'lucide-react';
import type { AccountType } from '../core/model';

const GROUPS: Record<string, LucideIcon> = {
  A1: Landmark, A2: Landmark, A3: Landmark, A4: Landmark, A5: Users, A6: Banknote, A7: Receipt, A8: CircleHelp,
  B1: CreditCard, B2: CreditCard, B3: Wallet, B4: Smartphone, B5: Globe, B6: Bus, B7: Gift, B8: Star, B9: ArrowRightLeft, B10: ShoppingBag, B11: Coins,
  C1: HandCoins, C2: HandCoins, C3: House, C4: Smartphone, C5: Scale, C6: Briefcase, C7: Users, C8: HandCoins, C9: Wheat, C10: FileText,
  D1: ChartPie, D2: ChartPie, D3: ChartLine, D4: ChartLine, D5: ChartLine, D6: ChartLine, D7: ChartLine, D8: FileText, D9: Building2, D10: ChartPie, D11: Briefcase, D12: FileText, D13: Users, D14: Coins,
  D15: ChartLine, D16: Award, D17: FileText, D18: FileText, D19: Sprout,
  E1: Umbrella, E2: Shield, E3: Shield, E4: Users, E5: Shield, E6: Umbrella,
  F1: Sunset, F2: FileText, F3: PiggyBank, F4: Sunset, F5: PiggyBank, F6: PiggyBank,
  G1: Zap, G2: Flame, G3: Flame, G4: Droplets, G5: Phone, G6: Wifi, G7: Tv, G8: Music, G9: KeyRound, G10: GraduationCap, G11: Building2, G12: TriangleAlert, G13: Users, G14: Sun,
  H1: ShoppingBag, H2: ShoppingCart, H3: Utensils, H4: Shirt, H5: Monitor, H6: Gift, H7: Fuel, H8: TrainFront, H9: Plane, H10: Car, H11: Stethoscope, H12: Dumbbell, H13: Clapperboard, H14: Gamepad2,
  H15: Truck, H16: Scale, H17: Wine, H18: Hammer, H19: PawPrint, H20: Baby, H21: PartyPopper, H22: Heart, H23: Printer, H24: Recycle,
  I1: Briefcase, I2: Store, I3: Landmark, I4: Receipt, I5: Stamp, I6: Users, I7: HandHeart, I8: Wheat, I9: Trophy, I10: Gavel,
  J1: Gem, J2: KeyRound, J3: Store, J4: Users, J5: Globe, J6: Bitcoin, J7: Lightbulb, J8: Users, J9: BookOpen, J10: CircleHelp, J11: Target,
};

const TYPES: Record<AccountType, LucideIcon> = {
  cash: Banknote, bank: Landmark, wallet: Wallet, savings: PiggyBank, investment: ChartPie, thing: Gem, lent: Users, waiting: Receipt, card: CreditCard, loan: HandCoins, borrowed: Users, advance: Briefcase,
  income: Leaf, expense: ShoppingBag, benefit: Briefcase, opening: FileText, sort: CircleHelp,
};

export const groupIcons = GROUPS;
export const iconFor = (from: string, type?: AccountType): LucideIcon => GROUPS[from] ?? (type ? TYPES[type] : Wrench);

/* Checked and approved logos can be added here later, with the full name as the key and an app file as the value.
   There are none yet. A logo always goes on a white tile beside its full name. It is never changed or used for a different company. */
const LOGOS: Record<string, string> = {};

export function Mark({ name = '', from, type, tone = 'plain' }: { name?: string; from: string; type?: AccountType; tone?: string }) {
  const logo = Object.hasOwn(LOGOS, name) ? LOGOS[name] : undefined;
  if (logo) return <span className="badge logo"><img src={logo} alt="" width="28" height="28" /></span>;
  const Icon = iconFor(from, type);
  return <span className={'badge ' + tone}><Icon size={20} aria-hidden="true" /></span>;
}
