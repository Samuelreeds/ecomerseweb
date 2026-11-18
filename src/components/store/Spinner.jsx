// @ts-nocheck
import React from "react";

/**
 * The storefront's standard loading spinner (previously repeated inline).
 * @param {{ className?: string }} props
 */
export default function Spinner({ className = "" }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`w-6 h-6 border border-foreground border-t-transparent rounded-full animate-spin ${className}`}
    />
  );
}
