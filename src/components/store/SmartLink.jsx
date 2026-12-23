import React from "react";
import { Link } from "react-router-dom";

/**
 * Link for admin-entered URLs: full http(s) URLs open in a new tab, mailto:/tel:
 * links are plain anchors, and store paths (e.g. /shop?filter=new) use the router.
 *
 * @param {{ to?: string, fallback?: string, className?: string, onClick?: any, children?: any, [key: string]: any }} props
 */
export default function SmartLink({ to, fallback = "/shop", className, onClick, children, ...rest }) {
  const href = (to || "").trim() || fallback;
  if (/^https?:\/\//i.test(href)) {
    return <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} className={className} {...rest}>{children}</a>;
  }
  if (/^(mailto|tel):/i.test(href)) {
    return <a href={href} onClick={onClick} className={className} {...rest}>{children}</a>;
  }
  return <Link to={href} onClick={onClick} className={className} {...rest}>{children}</Link>;
}
