import { relations } from "drizzle-orm";
import { account, session, user } from "./auth";
import { auditLog } from "./audit";
import { booking, payment, paymentRequest } from "./booking";
import { tour, vehicle } from "./catalog";
import { fleetCarouselSlide, guidePost } from "./cms";
import { inquiry } from "./inquiry";
import { pricingRule, siteSetting, transferRate, transferZone } from "./pricing";

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
  bookings: many(booking),
  assignedInquiries: many(inquiry),
  auditLogs: many(auditLog),
  guidePosts: many(guidePost),
  createdPaymentRequests: many(paymentRequest),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));

export const vehicleRelations = relations(vehicle, ({ many }) => ({
  bookings: many(booking),
  pricingRules: many(pricingRule),
  carouselSlides: many(fleetCarouselSlide),
}));

export const fleetCarouselSlideRelations = relations(fleetCarouselSlide, ({ one }) => ({
  vehicle: one(vehicle, { fields: [fleetCarouselSlide.vehicleId], references: [vehicle.id] }),
}));

export const tourRelations = relations(tour, ({ many }) => ({
  bookings: many(booking),
  pricingRules: many(pricingRule),
}));

export const transferZoneRelations = relations(transferZone, ({ many }) => ({
  airportRates: many(transferRate, { relationName: "airportZone" }),
  destinationRates: many(transferRate, { relationName: "destinationZone" }),
}));

export const transferRateRelations = relations(transferRate, ({ one }) => ({
  airportZone: one(transferZone, {
    fields: [transferRate.airportZoneId],
    references: [transferZone.id],
    relationName: "airportZone",
  }),
  destinationZone: one(transferZone, {
    fields: [transferRate.destinationZoneId],
    references: [transferZone.id],
    relationName: "destinationZone",
  }),
}));

export const pricingRuleRelations = relations(pricingRule, ({ one }) => ({
  vehicle: one(vehicle, { fields: [pricingRule.vehicleId], references: [vehicle.id] }),
  tour: one(tour, { fields: [pricingRule.tourId], references: [tour.id] }),
}));

export const siteSettingRelations = relations(siteSetting, ({ one }) => ({
  updatedBy: one(user, { fields: [siteSetting.updatedByUserId], references: [user.id] }),
}));

export const bookingRelations = relations(booking, ({ one, many }) => ({
  user: one(user, { fields: [booking.userId], references: [user.id] }),
  vehicle: one(vehicle, { fields: [booking.vehicleId], references: [vehicle.id] }),
  tour: one(tour, { fields: [booking.tourId], references: [tour.id] }),
  inquiry: one(inquiry, { fields: [booking.inquiryId], references: [inquiry.id] }),
  payments: many(payment),
  paymentRequests: many(paymentRequest),
}));

export const paymentRelations = relations(payment, ({ one }) => ({
  booking: one(booking, { fields: [payment.bookingId], references: [booking.id] }),
}));

export const paymentRequestRelations = relations(paymentRequest, ({ one }) => ({
  booking: one(booking, { fields: [paymentRequest.bookingId], references: [booking.id] }),
  createdBy: one(user, { fields: [paymentRequest.createdByUserId], references: [user.id] }),
}));

export const inquiryRelations = relations(inquiry, ({ one, many }) => ({
  assignedTo: one(user, { fields: [inquiry.assignedToUserId], references: [user.id] }),
  bookings: many(booking),
}));

export const auditLogRelations = relations(auditLog, ({ one }) => ({
  actor: one(user, { fields: [auditLog.actorUserId], references: [user.id] }),
}));

export const guidePostRelations = relations(guidePost, ({ one }) => ({
  author: one(user, { fields: [guidePost.authorUserId], references: [user.id] }),
}));
