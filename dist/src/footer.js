import { policyLinks } from './policy-links.js';

export function storefrontFooter(activePolicy) {
  return `<footer class="orrion-footer">
    <div class="footer-signature">
      <a class="footer-brand" href="/?shop=1" data-action="tab" data-value="Home" aria-label="ORRION home">
        <img src="/assets/orrion-lockup.svg" width="154" height="37" alt="ORRION" loading="lazy">
      </a>
      <p>Viral finds, trending gadgets & gifts</p>
    </div>
    <div class="footer-columns">
      <div><h2>Shop</h2>
        <nav aria-label="Shop">
          <a href="/products/" data-action="tab" data-value="Products">All products</a>
          <a href="/categories/" data-action="tab" data-value="Categories">Categories</a>
          <a href="/orders/" data-action="tab" data-value="Orders">My orders</a>
          <a href="/account/">My account</a>
        </nav>
      </div>
      <div><h2>Policies</h2>${policyLinks(activePolicy)}</div>
    </div>
    <div class="footer-care">
      <div><h2>Customer care</h2>
        <a href="mailto:weorrion@proton.me">weorrion@proton.me
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13"/></svg>
        </a>
      </div>
      <a class="footer-top" href="#top" data-action="back-to-top" aria-label="Back to top">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21V3m-8 8 8-8 8 8"/></svg>
      </a>
    </div>
    <div class="footer-base">
      <span>© ORRION</span>
      <a href="https://rynovel.com" target="_blank" rel="noopener noreferrer">Design & development by <strong>Rynovel</strong></a>
    </div>
  </footer>`;
}
