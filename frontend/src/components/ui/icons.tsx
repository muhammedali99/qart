/**
 * Icon set — charte: 1.8 px stroke, rounded corners, a single colour, never emoji.
 * Lucide icons are wrapped so every icon gets the brand stroke width by default.
 */
import type { ComponentType } from 'react';
import type { LucideProps } from 'lucide-react';
import * as L from 'lucide-react';

function brand(Icon: ComponentType<LucideProps>) {
  const Wrapped = (props: LucideProps) => <Icon strokeWidth={1.8} aria-hidden="true" {...props} />;
  Wrapped.displayName = `Icon(${Icon.displayName || 'icon'})`;
  return Wrapped;
}

export const CartIcon = brand(L.ShoppingCart);
export const SearchIcon = brand(L.Search);
export const UserIcon = brand(L.User);
export const TruckIcon = brand(L.Truck);
export const ShieldIcon = brand(L.ShieldCheck);
export const StoreIcon = brand(L.Store);
export const CheckIcon = brand(L.Check);
export const CloseIcon = brand(L.X);
export const MinusIcon = brand(L.Minus);
export const PlusIcon = brand(L.Plus);
export const ChevronLeftIcon = brand(L.ChevronLeft);
export const ChevronRightIcon = brand(L.ChevronRight);
export const ChevronDownIcon = brand(L.ChevronDown);
export const FiltersIcon = brand(L.SlidersHorizontal);
export const TrashIcon = brand(L.Trash2);
export const PackageIcon = brand(L.Package);
export const PackageCheckIcon = brand(L.PackageCheck);
export const CardIcon = brand(L.CreditCard);
export const LockIcon = brand(L.Lock);
export const MenuIcon = brand(L.Menu);
export const LogOutIcon = brand(L.LogOut);
export const AlertIcon = brand(L.TriangleAlert);
export const InfoIcon = brand(L.Info);
export const SuccessIcon = brand(L.CircleCheck);
export const ErrorIcon = brand(L.CircleX);
export const ArrowRightIcon = brand(L.ArrowRight);
export const ArrowLeftIcon = brand(L.ArrowLeft);
export const MapPinIcon = brand(L.MapPin);
export const MailIcon = brand(L.Mail);
export const ClockIcon = brand(L.Clock);
export const CopyIcon = brand(L.Copy);
export const BadgeCheckIcon = brand(L.BadgeCheck);
export const HomeIcon = brand(L.House);
export const LaptopIcon = brand(L.Laptop);
export const CpuIcon = brand(L.Cpu);
export const DriveIcon = brand(L.HardDrive);
export const MonitorIcon = brand(L.Monitor);
export const KeyboardIcon = brand(L.Keyboard);
export const RefreshIcon = brand(L.RotateCcw);
