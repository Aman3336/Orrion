export const policies = [
  ['privacy-policy','Privacy Policy','Privacy'],
  ['terms-and-conditions','Terms and Conditions','Terms'],
  ['refund-and-replacement','Refund and Replacement Policy','Refunds & replacements'],
  ['payment-and-delivery','Payment and Delivery Policy','Payment & delivery'],
];
export function policyLinks(active) {
  return '<nav class="policy-links" aria-label="Store policies">' +
    policies.map(([path,title,label]) =>
      `<a href="/${path}/" aria-label="${title}"${active === path ? ' aria-current="page"' : ''}>${label}</a>`
    ).join('') + '</nav>';
}
