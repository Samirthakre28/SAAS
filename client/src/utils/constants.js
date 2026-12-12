/**
 * Student OS — Core Shared Constants
 * Authoritative single source of truth for frontend configurations.
 */

export const APP_NAME = 'Student OS'
export const TAGLINE = 'Plan. Execute. Track. Compete. Improve.'

// Official Student OS Pricing Tiers (INR Prepaid Model)
export const PRICING_PLANS = [
  {
    id: 'free',
    name: 'Free Starter',
    price: 0,
    priceLabel: '₹0',
    durationLabel: 'forever',
    durationDays: 0,
    description: 'Essential tools to build your first habits.'
  },
  {
    id: '1_month',
    name: '1 Month',
    subtitle: 'Exam Sprint',
    price: 99,
    priceLabel: '₹99',
    durationLabel: '30 days',
    durationDays: 30,
    description: 'Intensive 30-day exam preparation sprint.'
  },
  {
    id: '3_month',
    name: '3 Months',
    subtitle: 'Semester Pass',
    price: 249,
    priceLabel: '₹249',
    durationLabel: '90 days',
    durationDays: 90,
    savingsBadge: 'Save 16%',
    description: 'Complete semester coverage.'
  },
  {
    id: '6_month',
    name: '6 Months',
    subtitle: 'Academic Year',
    price: 449,
    priceLabel: '₹449',
    durationLabel: '180 days',
    durationDays: 180,
    savingsBadge: 'Save 25%',
    isPopular: true,
    description: 'Long-term momentum pass for multi-semester excellence.'
  }
]

// Backward-compatible PRICING reference
export const PRICING = {
  FREE_AMOUNT_INR: 0,
  MONTH_1_AMOUNT_INR: 99,
  MONTH_3_AMOUNT_INR: 249,
  MONTH_6_AMOUNT_INR: 449,
  CURRENCY: 'INR'
}

// Canonical Habit Categories (matching Habit Mongoose schema)
export const HABIT_CATEGORIES = [
  'study',
  'fitness',
  'skills',
  'health',
  'personal',
  'custom'
]

// Canonical Student Focus Areas (matching User preferences schema & Onboarding)
export const FOCUS_AREAS = [
  'academics',
  'coding',
  'fitness',
  'growth',
  'health'
]
