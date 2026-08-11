/**
 * Nilai runtime enum (closed vocabulary) — MIRROR CHECK constraint DB
 * (db-migration/V001__initial_schema.sql). Union type-nya di `@anekasnack/types`.
 * Dipakai untuk iterasi (dropdown/select), validasi zod (contracts), & seed mock.
 */
import type {
  ActivityKind,
  ActivityServiceType,
  ActivityStatus,
  CargoStatus,
  ExpenseCategory,
  FocReason,
  InvoiceStatus,
  MovementRefType,
  MovementType,
  NotificationType,
  OpnameStatus,
  OutletStatus,
  PackageType,
  Platform,
  QuotationStatus,
  ReceiptStatus,
  RefundMethod,
  RefundStatus,
  StockCondition,
  StockLocationType,
  TitipStatus,
  TopupStatus,
  TrendDirection,
  TripStatus,
} from "@anekasnack/types";

export const OUTLET_STATUSES: readonly OutletStatus[] = ["PENDING_APPROVAL", "ACTIVE", "INACTIVE"];
export const STOCK_LOCATION_TYPES: readonly StockLocationType[] = [
  "WAREHOUSE",
  "VAN",
  "CARGO_IN_TRANSIT",
  "CARGO_TITIP",
  "OUTLET",
];
export const STOCK_CONDITIONS: readonly StockCondition[] = ["GOOD", "OBBF", "SPOILED"];
export const MOVEMENT_TYPES: readonly MovementType[] = ["IN", "OUT", "ADJUSTMENT", "TRANSFER"];
export const MOVEMENT_REF_TYPES: readonly MovementRefType[] = [
  "PRODUCTION",
  "VAN_LOADING",
  "CARGO_SHIPMENT",
  "CARGO_PICKUP",
  "CARGO_TITIP",
  "QUOTATION",
  "RETURN",
  "OPNAME_ADJUSTMENT",
  "FOC",
  "SWAP",
  "MANUAL",
];
export const OPNAME_STATUSES: readonly OpnameStatus[] = ["DRAFT", "COMPLETED"];
export const TRIP_STATUSES: readonly TripStatus[] = ["PLANNED", "IN_PROGRESS", "CLOSED"];
export const PACKAGE_TYPES: readonly PackageType[] = ["KARDUS", "PLASTIK", "LOOSE"];
export const CARGO_STATUSES: readonly CargoStatus[] = ["IN_TRANSIT", "PICKED_UP", "CANCELED"];
export const ACTIVITY_STATUSES: readonly ActivityStatus[] = ["STARTED", "COMPLETED", "CANCELED"];
export const ACTIVITY_KINDS: readonly ActivityKind[] = ["OUTLET_VISIT", "WALK_IN"];
export const ACTIVITY_SERVICE_TYPES: readonly ActivityServiceType[] = ["NORMAL", "CLOSED"];
export const RECEIPT_STATUSES: readonly ReceiptStatus[] = ["ACTIVE", "VOID"];
export const QUOTATION_STATUSES: readonly QuotationStatus[] = ["PENDING", "SUCCESS"];
export const INVOICE_STATUSES: readonly InvoiceStatus[] = ["UNPAID", "PARTIAL", "PAID", "VOID"];
export const FOC_REASONS: readonly FocReason[] = ["SAMPLE", "PROMO", "BONUS", "COMPLAINT_COMPENSATION", "OTHER"];
export const REFUND_METHODS: readonly RefundMethod[] = ["CASH", "CREDIT"];
export const REFUND_STATUSES: readonly RefundStatus[] = ["PENDING_APPROVAL", "APPROVED", "REJECTED"];
export const EXPENSE_CATEGORIES: readonly ExpenseCategory[] = [
  "FUEL",
  "FOOD",
  "TOLL",
  "PARKING",
  "LODGING",
  "CIGARETTE",
  "OTHER",
];
export const TITIP_STATUSES: readonly TitipStatus[] = ["OPEN", "PICKED_UP"];
export const TOPUP_STATUSES: readonly TopupStatus[] = [
  "PENDING",
  "FULFILLED",
  "PARTIALLY_FULFILLED",
  "REJECTED",
];
export const NOTIFICATION_TYPES: readonly NotificationType[] = [
  "OUTLET_PENDING",
  "REFUND_PENDING",
  "LOW_STOCK",
  "TRIP_SYNC_ERROR",
  "OVERDUE_RECEIVABLE",
  "TOPUP_PENDING",
  "GENERIC",
];
export const TREND_DIRECTIONS: readonly TrendDirection[] = ["UP", "DOWN", "FLAT"];
export const PLATFORMS: readonly Platform[] = ["WEB", "MOBILE"];
