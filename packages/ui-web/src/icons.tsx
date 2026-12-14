"use client"
import * as React from "react"
import { DESIGN_ICON_PATHS, type DesignIconName } from "./icon-paths"
import { cn } from "./cn"

export interface IconProps extends Omit<React.SVGProps<SVGSVGElement>, "ref" | "name"> { size?: number | string; strokeWidth?: number | string }

/** One design-system icon: 24px grid, 1.75 stroke, round caps, colour from currentColor. Hidden from screen readers unless an aria-label is given. */
export function Icon({ name, size = 24, strokeWidth = 1.75, className, ...rest }: IconProps & { name: DesignIconName }) {
  const labelled = Boolean(rest["aria-label"])
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={cn("ds-icon shrink-0", className)} aria-hidden={labelled ? undefined : true} role={labelled ? "img" : undefined} {...rest}>
      <path d={DESIGN_ICON_PATHS[name]} />
    </svg>
  )
}

const make = (name: DesignIconName, display: string) => { const C = (p: IconProps) => <Icon name={name} {...p} />; C.displayName = display; return C }

export const Activity = make("activity", "Activity")
export const AlertCircle = make("info", "AlertCircle")
export const AlertTriangle = make("alert", "AlertTriangle")
export const Archive = make("box", "Archive")
export const ArrowDownRight = make("arrowDownRight", "ArrowDownRight")
export const ArrowLeft = make("back", "ArrowLeft")
export const ArrowRight = make("arrowRight", "ArrowRight")
export const ArrowUpRight = make("arrowUpRight", "ArrowUpRight")
export const Ban = make("ban", "Ban")
export const Banknote = make("banknote", "Banknote")
export const Bell = make("bell", "Bell")
export const Bike = make("truck", "Bike")
export const Briefcase = make("bag", "Briefcase")
export const CalendarCheck = make("calendar", "CalendarCheck")
export const CalendarClock = make("calendar", "CalendarClock")
export const CalendarOff = make("calendar", "CalendarOff")
export const Check = make("check", "Check")
export const CheckCircle2 = make("circleCheck", "CheckCircle2")
export const ChevronDown = make("down", "ChevronDown")
export const ChevronRight = make("chevron", "ChevronRight")
export const ChevronsUpDown = make("chevronUpDown", "ChevronsUpDown")
export const Circle = make("circle", "Circle")
export const ClipboardList = make("list", "ClipboardList")
export const Clock = make("clock", "Clock")
export const Copy = make("copy", "Copy")
export const Download = make("download", "Download")
export const ExternalLink = make("external", "ExternalLink")
export const FileText = make("receipt", "FileText")
export const FileUp = make("fileUp", "FileUp")
export const FileWarning = make("alert", "FileWarning")
export const Globe = make("globe", "Globe")
export const HelpCircle = make("info", "HelpCircle")
export const Home = make("home", "Home")
export const Hourglass = make("hourglass", "Hourglass")
export const ImagePlus = make("image", "ImagePlus")
export const Inbox = make("inbox", "Inbox")
export const KeyRound = make("key", "KeyRound")
export const Landmark = make("store", "Landmark")
export const Lock = make("lock", "Lock")
export const Mail = make("mail", "Mail")
export const MapPin = make("pin", "MapPin")
export const Menu = make("menu", "Menu")
export const Dots = make("dots", "Dots")
export const Bolt = make("bolt", "Bolt")
export const MessageSquare = make("chat", "MessageSquare")
export const MinusCircle = make("circleMinus", "MinusCircle")
export const Pencil = make("edit", "Pencil")
export const Package = make("box", "Package")
export const PackageCheck = make("package", "PackageCheck")
export const PackageMinus = make("package", "PackageMinus")
export const Phone = make("phone", "Phone")
export const Plus = make("plus", "Plus")
export const Receipt = make("receipt", "Receipt")
export const RotateCcw = make("rotate", "RotateCcw")
export const Search = make("search", "Search")
export const SearchX = make("search", "SearchX")
export const Send = make("send", "Send")
export const Settings = make("settings", "Settings")
export const ShieldCheck = make("shield", "ShieldCheck")
export const Star = make("star", "Star")
export const Store = make("store", "Store")
export const Timer = make("clock", "Timer")
export const Trash2 = make("trash", "Trash2")
export const Truck = make("truck", "Truck")
export const Undo2 = make("undo", "Undo2")
export const Upload = make("upload", "Upload")
export const UploadCloud = make("upload", "UploadCloud")
export const UserRound = make("user", "UserRound")
export const Users = make("users", "Users")
export const Video = make("video", "Video")
export const Wallet = make("wallet", "Wallet")
export const X = make("x", "X")
export const XCircle = make("circleX", "XCircle")

// Not in the design set yet: Lucide, restyled by the same stroke rule in globals.css.
export { Loader2, LogOut } from "lucide-react"

/** Type of any icon component exported here (what nav items and tiles hold). */
export type LucideIcon = React.ComponentType<IconProps>
