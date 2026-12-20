export const PARTNER_DASHBOARD_PATH = "/partner/dashboard";
export const PARTNER_APPROVED_PARAM = "approved";

// Makes the proxy reload the role; keep in sync with public/sw.js.
export const PARTNER_APPROVED_HREF = `${PARTNER_DASHBOARD_PATH}?${PARTNER_APPROVED_PARAM}=1`;
