"use strict";
/* The privacy policy and terms, shown at #/privacy and accepted when an account is created.
   After changing what they say, change the date too. If the site starts collecting or sharing anything new, say so here first. */
const LEGAL = {
  date: "December 28, 2026",
  age: 16,
  contact: `<a class="text" href="https://www.instagram.com/verse73_/" target="_blank" rel="noopener">@verse73_ on Instagram</a>`,
};
function legalPage() {
  const out = (url, t) => `<a class="text" href="${url}" target="_blank" rel="noopener">${t}</a>`;
  return `<h1>Privacy and terms</h1><p class="muted">Last changed ${LEGAL.date}</p>
  <section class="prose"><p>verse73 is a free personal project run by ${LEGAL.contact}, not a business. An account exists for one reason: so you can save verses and find them again on any device. You can use everything else without one.</p></section>

  <section class="prose"><h2>Privacy policy</h2>
    <h3>What is kept if you create an account</h3>
    <ul>
      <li><strong>Your email address</strong>, to sign you in and to send a link if you forget your password.</li>
      <li><strong>Your password</strong>, stored in scrambled form. Not even @verse73_ can read it.</li>
      <li><strong>The verses and connections you save</strong>, and when you saved them. Saving Bible verses may suggest something about your religious beliefs, which some laws treat as sensitive.</li>
      <li><strong>Sign-in records</strong>: when your account was created and last used, and the internet address and browser type used to sign in, which help prevent abuse.</li>
    </ul>
    <p>You don't give your name, and there are no ads, tracking or analytics. Your information is never sold, and it is used only to run your account.</p>

    <h3>Who can see it</h3>
    <p>Other visitors can't see your account or your saves. @verse73_ can see email addresses, sign-in dates and saves in the system that stores them, and looks only when needed to fix a problem, answer a request or stop abuse.</p>
    <p>Google stores the accounts and saves through its ${out("https://firebase.google.com/support/privacy", "Firebase service")}, on computers that may be outside your country, where that country's laws apply. Information would otherwise be handed over only if the law required it.</p>

    <h3>If you don't have an account</h3>
    <p>The site uses no cookies. Your browser keeps your settings, the last verse you opened and, for offline use, a copy of the site. GitHub hosts the site and, like any web host, records the internet addresses of visitors: see ${out("https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement", "GitHub's privacy statement")}.</p>
    <p>If you add your own Claude API key in Settings, the key stays in your browser. When you ask for an analysis, the key and the two passages go straight to Anthropic, the company that makes Claude.</p>

    <h3>How long it is kept</h3>
    <p>Your email address and saves are kept until you delete them. Google keeps logged internet addresses for a few weeks. After you delete your account, copies can remain in Google's backups for up to about six months.</p>

    <h3>Your choices</h3>
    <ul>
      <li>See your saves, or remove any of them, on the Saved page.</li>
      <li>Delete your account and every save at any time in Settings, under Delete account. This also withdraws your agreement to this policy.</li>
      <li>Ask for a copy of your information, a correction, or help deleting it: message ${LEGAL.contact}.</li>
    </ul>

    <h3>Age</h3>
    <p>You must be ${LEGAL.age} or older to create an account. If you learn that someone younger has made one, send a message and it will be deleted.</p>

    <h3>Security and changes</h3>
    <p>Information is encrypted on its way to Google, and each account can open only its own saves. No system is perfectly safe, so use a password you don't use elsewhere. If this policy changes, the new version and its date will appear on this page. If your information would be used in a new way, you'll be asked first.</p>
  </section>

  <section class="prose"><h2>Terms of use</h2>
    <ul>
      <li>verse73 is free and comes as it is. It may change, break or close, and saves could be lost, so keep your own copy of anything that matters to you.</li>
      <li>It is a reading aid, not official Church teaching. Software found the connections in old commentaries, and some will be wrong.</li>
      <li>Keep your password to yourself, and don't try to break the site, overload it or open anyone else's account. An account used that way may be removed.</li>
      <li>You use verse73 at your own risk. If something goes wrong, @verse73_ is not liable.</li>
    </ul>
  </section>`;
}
const legalLink = t => `<a class="text" href="#/privacy" target="_blank" rel="noopener">${t}</a>`;      // opens beside the sign-up form, so nothing typed there is lost
