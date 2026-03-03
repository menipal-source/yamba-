#!/usr/bin/env python3
"""
Add blog nav link and footer link to all HTML pages.
Type A (root + articles + guides): has class="nav-cta" on contact link
Type B (categories + locations): different nav/footer structure
"""
import os, re

ROOT = '/Users/menipal/Desktop/website test'
SKIP_FILES = {'_template.html', 'template.html', 'admin.html', 'login.html', 'blog.html', 'qa-link-check.mjs', 'qa-blog-links.py'}

def find_html_files(root):
    files = []
    skip_dirs = {'node_modules', '.git', 'brand_assets', 'img', 'images', '.claude'}
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in skip_dirs]
        for f in filenames:
            if f.endswith('.html') and f not in SKIP_FILES:
                files.append(os.path.join(dirpath, f))
    return files

def process_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        original = f.read()

    content = original
    rel = os.path.relpath(filepath, ROOT)
    depth = rel.count(os.sep)
    is_root = (depth == 0)
    blog_path = 'blog.html' if is_root else '../../blog.html'
    contact_path = 'contact.html' if is_root else '../../contact.html'
    is_type_a = 'class="nav-cta"' in content
    is_type_b = not is_type_a

    # Skip if blog link already exists
    if blog_path in content:
        return False, 'already has blog link'

    changes = []

    # ── NAV DESKTOP ──────────────────────────────────────────────────

    if is_type_a:
        # Insert blog <li> before the nav-cta contact link
        old = f'<li><a href="{contact_path}" class="nav-cta">'
        new = f'<li><a href="{blog_path}">בלוג</a></li>\n          <li><a href="{contact_path}" class="nav-cta">'
        if old in content:
            content = content.replace(old, new, 1)
            changes.append('desktop nav (Type A)')
    else:
        # Type B: insert before first contact <li> in desktop nav-links
        # Pattern: <li><a href="../../contact.html">צור קשר</a></li>
        old = f'<li><a href="{contact_path}">צור קשר</a></li>'
        new = f'<li><a href="{blog_path}">בלוג</a></li>\n      <li><a href="{contact_path}">צור קשר</a></li>'
        if old in content:
            content = content.replace(old, new, 1)  # only first occurrence = desktop nav
            changes.append('desktop nav (Type B)')

    # ── NAV MOBILE ───────────────────────────────────────────────────

    if is_type_a:
        # Mobile nav uses <ul><li> structure — insert blog before last <li> (צור קשר)
        old = f'<li><a href="{contact_path}">צור קשר</a></li>'
        new = f'<li><a href="{blog_path}">בלוג</a></li>\n        <li><a href="{contact_path}">צור קשר</a></li>'
        # Replace all occurrences (covers both nav that might have already been updated above
        # and mobile nav - but desktop was already replaced with nav-cta pattern so safe)
        if old in content:
            content = content.replace(old, new)
            changes.append('mobile nav (Type A)')
    else:
        # Type B mobile uses <nav class="nav-mobile-links"> with bare <a> tags
        # Insert blog link before the contact <a> in nav-mobile-links
        # Pattern within nav-mobile-links: lines ending with contact.html">צור קשר</a>
        old = f'    <a href="{contact_path}">צור קשר</a>'
        new = f'    <a href="{blog_path}">בלוג</a>\n    <a href="{contact_path}">צור קשר</a>'
        if old in content:
            content = content.replace(old, new)
            changes.append('mobile nav (Type B)')

    # ── FOOTER ───────────────────────────────────────────────────────

    if is_type_a:
        # All Type A footers have a "מאמרים" column.
        # The first article link varies by page type:
        possible_first_articles = [
            'href="pages/articles/how-to-choose.html"',   # root pages
            'href="../articles/how-to-choose.html"',       # guides/*
            'href="how-to-choose.html"',                   # articles/*
        ]
        inserted_footer = False
        for first_article_href in possible_first_articles:
            if first_article_href in content:
                old = f'<li><a {first_article_href}>'
                new = f'<li><a href="{blog_path}">בלוג — כל התוכן ←</a></li>\n          <li><a {first_article_href}>'
                content = content.replace(old, new, 1)
                changes.append('footer מאמרים column (Type A)')
                inserted_footer = True
                break
        if not inserted_footer:
            changes.append('footer NOT updated (how-to-choose not found)')
    else:
        # Type B footers have "האתר" column with: ראשי, גלריה, מחירים, צור קשר
        # Insert blog as first item in "האתר" column's <ul>
        old = '<h4>האתר</h4>\n    <ul>'
        new = '<h4>האתר</h4>\n    <ul>\n      <li><a href="../../blog.html">בלוג</a></li>'
        if old in content:
            content = content.replace(old, new, 1)
            changes.append('footer האתר column (Type B)')
        else:
            # Try alternative whitespace
            old2 = '<h4>האתר</h4>\n        <ul>'
            new2 = '<h4>האתר</h4>\n        <ul>\n          <li><a href="../../blog.html">בלוג</a></li>'
            if old2 in content:
                content = content.replace(old2, new2, 1)
                changes.append('footer האתר column (Type B alt)')

    if content != original:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        return True, ', '.join(changes) if changes else 'changed'
    else:
        return False, 'no changes made: ' + str(changes)


def main():
    files = find_html_files(ROOT)
    updated = 0
    skipped = 0
    errors = []

    for fp in sorted(files):
        rel = os.path.relpath(fp, ROOT)
        try:
            changed, reason = process_file(fp)
            if changed:
                print(f'  ✓ {rel}  [{reason}]')
                updated += 1
            else:
                print(f'  - {rel}  ({reason})')
                skipped += 1
        except Exception as e:
            print(f'  ✗ {rel}  ERROR: {e}')
            errors.append(rel)

    print(f'\n=== Summary ===')
    print(f'Updated: {updated}')
    print(f'Skipped: {skipped}')
    print(f'Errors:  {len(errors)}')
    if errors:
        print('Error files:', errors)


if __name__ == '__main__':
    main()
