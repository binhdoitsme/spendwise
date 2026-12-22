import fs from "node:fs";
import path from "node:path";
import {
  readUserGuideMarkdown,
  renderUserGuide,
  renderUserGuideMarkdown,
  resolveGuideScreenshotPath,
  slugifyHeading,
} from "./user-guide";

describe("slugifyHeading", () => {
  it("matches GitHub-style anchors for the guide headings", () => {
    expect(slugifyHeading("1. Getting started")).toBe("1-getting-started");
    expect(slugifyHeading("9. Appendix: API-only features")).toBe(
      "9-appendix-api-only-features"
    );
    expect(slugifyHeading("What's coming")).toBe("whats-coming");
    expect(slugifyHeading("1. Read the journal's monthly summary")).toBe(
      "1-read-the-journals-monthly-summary"
    );
  });
});

describe("renderUserGuideMarkdown", () => {
  it("renders headings with GitHub-style ids and de-duplicates repeats", () => {
    const html = renderUserGuideMarkdown("# Title\n\n## 1. Getting started\n");
    expect(html).toContain('<h1 id="title">Title</h1>');
    expect(html).toContain('<h2 id="1-getting-started">1. Getting started</h2>');
    const dup = renderUserGuideMarkdown("## Known issues\n\n## Known issues\n");
    expect(dup).toContain('id="known-issues"');
    expect(dup).toContain('id="known-issues-1"');
  });

  it("rewrites guide screenshots to the /help/screenshots route", () => {
    const html = renderUserGuideMarkdown(
      "![Sign-in page](user-guide/screenshots/01-onboarding-01-sign-in-page.png)\n"
    );
    expect(html).toContain(
      '<img src="/help/screenshots/01-onboarding-01-sign-in-page.png" alt="Sign-in page" />'
    );
  });

  it("keeps in-page anchors and turns repo-relative file links into plain refs", () => {
    const html = renderUserGuideMarkdown(
      "See [1.2](#2-register-an-account) and [`Business.md`](../Business.md).\n"
    );
    expect(html).toContain('<a href="#2-register-an-account">1.2</a>');
    expect(html).toContain(
      '<span class="guide-file-ref"><code>Business.md</code></span>'
    );
    expect(html).not.toContain('href="../Business.md"');
  });

  it("renders fenced code blocks with a language class and escapes HTML", () => {
    const html = renderUserGuideMarkdown(
      "```json\n{\"a\": \"<b>\"}\n```\n"
    );
    expect(html).toContain('<pre><code class="language-json">');
    expect(html).toContain("&quot;a&quot;: &quot;&lt;b&gt;&quot;");
    expect(html).not.toContain("<b>");
  });

  it("renders bold, italics and inline code", () => {
    const html = renderUserGuideMarkdown(
      "Press **Save** on a *linked* account using `Save Profile`.\n"
    );
    expect(html).toContain("<strong>Save</strong>");
    expect(html).toContain("<em>linked</em>");
    expect(html).toContain("<code>Save Profile</code>");
  });

  it("renders ordered and unordered lists", () => {
    const html = renderUserGuideMarkdown("- one\n- two\n\n1. first\n2. second\n");
    expect(html).toContain("<ul><li>one</li><li>two</li></ul>");
    expect(html).toContain("<ol><li>first</li><li>second</li></ol>");
  });

  it("renders blockquotes, including nested code fences", () => {
    const html = renderUserGuideMarkdown(
      "> **Known issue.** Use this:\n>\n> ```bash\n> curl http://x\n> ```\n>\n> Then retry.\n"
    );
    expect(html).toContain("<blockquote>");
    expect(html).toContain("<strong>Known issue.</strong>");
    expect(html).toContain('<code class="language-bash">curl http://x</code>');
    expect(html).toContain("<p>Then retry.</p>");
    // The blockquote prefix must be stripped from nested content.
    expect(html).not.toContain("&gt;");
  });

  it("renders the real guide with every screenshot routed to /help/screenshots and no dead relative links", () => {
    const html = renderUserGuideMarkdown(readUserGuideMarkdown());
    const screenshotImgs = html.match(/src="\/help\/screenshots\/[^"]+\.png"/g) ?? [];
    expect(screenshotImgs.length).toBeGreaterThan(50);
    expect(html).not.toContain('src="user-guide/screenshots/');
    expect(html).not.toContain('href="../');
    // No leftover bold markers outside inline/fenced code (masked card
    // numbers like (**** 1234) legitimately contain **).
    const withoutCode = html.replace(/<code[\s\S]*?<\/code>/g, "");
    expect(withoutCode).not.toContain("**");
    // The user guide carries no API walkthroughs, test-harness references,
    // or back-matter sections (planned features and known issues are tracked
    // in docs/upcoming-features.md and docs/known-issues.md).
    expect(html).not.toContain("/api/");
    expect(html).not.toContain("e2e/user-guide");
    expect(html).not.toContain("language-bash");
    expect(html).not.toContain('id="regenerating-this-guide"');
    expect(html).not.toContain('id="9-appendix-api-only-features"');
    expect(html).not.toContain('id="whats-coming"');
    expect(html).not.toContain("id=\"known-issues\"");
  });
});

describe("Vietnamese guide", () => {
  it("reads the Vietnamese edition with its translated title", () => {
    expect(readUserGuideMarkdown("vi")).toMatch(
      /^# Hướng dẫn sử dụng SpendWise/
    );
  });

  it("renders the real Vietnamese guide with valid anchors and the same screenshots as English", () => {
    const enHtml = renderUserGuideMarkdown(readUserGuideMarkdown("en"));
    const viHtml = renderUserGuideMarkdown(readUserGuideMarkdown("vi"));

    expect(viHtml).toContain('id="1-bắt-đầu"');
    expect(viHtml).toContain('id="6-mở-hướng-dẫn-trong-ứng-dụng"');
    expect(viHtml).not.toContain('src="user-guide/screenshots/');
    expect(viHtml).not.toContain('href="../');
    // No API appendix, test-script footers, back-matter sections or
    // regeneration instructions.
    expect(viHtml).not.toContain("/api/");
    expect(viHtml).not.toContain("e2e/user-guide");
    expect(viHtml).not.toContain("language-bash");
    expect(viHtml).not.toContain('id="tạo-lại-hướng-dẫn-này"');
    expect(viHtml).not.toContain('id="sắp-ra-mắt"');
    expect(viHtml).not.toContain('id="các-vấn-đề-đã-biết"');

    // Every in-page anchor link points at a heading id rendered on the page.
    const ids = new Set(
      (viHtml.match(/<h[1-6] id="([^"]+)"/g) ?? []).map((tag) =>
        tag.replace(/.*id="([^"]+)"/, "$1")
      )
    );
    const anchors = viHtml.match(/href="#[^"]+"/g) ?? [];
    expect(anchors.length).toBeGreaterThanOrEqual(8);
    for (const anchor of anchors) {
      expect(ids.has(anchor.replace(/^href="#|"$/g, ""))).toBe(true);
    }

    // Both editions share the same screenshot set (the Vietnamese UI shots).
    const images = (html: string) =>
      (html.match(/src="\/help\/screenshots\/[^"]+\.png"/g) ?? []).sort();
    expect(images(viHtml)).toEqual(images(enHtml));
    expect(images(viHtml).length).toBeGreaterThan(50);
  });
});

describe("renderUserGuide (sidebar table of contents)", () => {
  for (const [language, label] of [
    ["en", "Contents"],
    ["vi", "Mục lục"],
  ] as const) {
    it(`extracts the ${language} table of contents and keeps matches with body headings`, () => {
      const { tocHtml, bodyHtml } = renderUserGuide(
        readUserGuideMarkdown(language)
      );

      expect(tocHtml).toContain(`<nav class="guide-toc" aria-label="${label}">`);
      const tocLinks = tocHtml.match(/href="#[^"]+"/g) ?? [];
      expect(tocLinks).toHaveLength(8);

      // The Contents heading and its list are not duplicated in the article.
      expect(bodyHtml).not.toContain(`>${label}</h2>`);
      expect(bodyHtml).not.toContain('href="#1-');

      // Every sidebar link targets a heading rendered in the article body.
      const ids = new Set(
        (bodyHtml.match(/<h[1-6] id="([^"]+)"/g) ?? []).map((tag) =>
          tag.replace(/.*id="([^"]+)"/, "$1")
        )
      );
      for (const link of tocLinks) {
        expect(ids.has(link.replace(/^href="#|"$/g, ""))).toBe(true);
      }
    });
  }

  it("returns no toc and the full body when the markdown has no contents section", () => {
    const { tocHtml, bodyHtml } = renderUserGuide("# Title\n\nHello.\n");
    expect(tocHtml).toBe("");
    expect(bodyHtml).toContain('<h1 id="title">Title</h1>');
    expect(bodyHtml).toContain("<p>Hello.</p>");
  });
});

describe("resolveGuideScreenshotPath", () => {
  it("resolves an existing screenshot by file name", () => {
    const resolved = resolveGuideScreenshotPath(
      "01-onboarding-01-sign-in-page.png"
    );
    expect(resolved).not.toBeNull();
    expect(fs.existsSync(resolved!)).toBe(true);
    expect(path.dirname(resolved!)).toBe(
      path.join(process.cwd(), "docs", "user-guide", "screenshots")
    );
  });

  it("rejects traversal, other extensions and missing files", () => {
    expect(resolveGuideScreenshotPath("../user-guide.md")).toBeNull();
    expect(resolveGuideScreenshotPath("..%2Fuser-guide.md")).toBeNull();
    expect(resolveGuideScreenshotPath("01-onboarding-01-sign-in-page.jpg")).toBeNull();
    expect(resolveGuideScreenshotPath("does-not-exist.png")).toBeNull();
    expect(resolveGuideScreenshotPath("")).toBeNull();
  });
});
