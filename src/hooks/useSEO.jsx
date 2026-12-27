import { useEffect } from 'react';
import { useLocalization } from '@/lib/localization-context';

/**
 * @param {Object} params
 * @param {string} [params.title]
 * @param {string} [params.description]
 * @param {string} [params.canonicalUrl]
 * @param {string} [params.ogType='website']
 * @param {string} [params.ogImage]
 * @param {Object|null} [params.schema]
 * @param {Object|null} [params.breadcrumbSchema]
 */
export function useSEO({
  title,
  description,
  canonicalUrl,
  ogType = 'website',
  ogImage,
  schema,
  breadcrumbSchema
}) {
  // Store name is editable in the admin portal (Store → Store name).
  const { setting } = /** @type {any} */ (useLocalization());
  const storeName = setting('store.name') || 'NOIR MTD';

  useEffect(() => {
    // On cleanup, tags this page added are removed and tags already in index.html get their old value back,
    // so the default description and share image stay in place for the next page.
    /** @type {Array<() => void>} */
    const undo = [];

    /**
     * @param {string} attrName 
     * @param {string} attrValue 
     * @param {string} content 
     */
    const setMetaTag = (attrName, attrValue, content) => {
      if (!content) return;
      let element = document.querySelector(`meta[${attrName}="${attrValue}"]`);
      if (!element) {
        const created = document.createElement('meta');
        created.setAttribute(attrName, attrValue);
        document.head.appendChild(created);
        undo.push(() => created.remove());
        element = created;
      } else {
        const existing = element;
        const previous = existing.getAttribute('content') ?? '';
        undo.push(() => existing.setAttribute('content', previous));
      }
      element.setAttribute('content', content);
    };

    if (title) {
      document.title = `${title} | ${storeName}`;
      setMetaTag('property', 'og:title', title);
      setMetaTag('name', 'twitter:title', title);
    }

    if (description) {
      setMetaTag('name', 'description', description);
      setMetaTag('property', 'og:description', description);
      setMetaTag('name', 'twitter:description', description);
    }

    const url = canonicalUrl || window.location.href.split('?')[0];
    let link = document.querySelector("link[rel='canonical']");
    if (!link) {
      const created = document.createElement('link');
      created.setAttribute('rel', 'canonical');
      document.head.appendChild(created);
      undo.push(() => created.remove());
      link = created;
    } else {
      const existing = link;
      const previous = existing.getAttribute('href') ?? '';
      undo.push(() => existing.setAttribute('href', previous));
    }
    link.setAttribute('href', url);
    
    setMetaTag('property', 'og:url', url);
    setMetaTag('property', 'og:type', ogType);
    setMetaTag('property', 'og:site_name', storeName);

    if (ogImage) {
      setMetaTag('property', 'og:image', ogImage);
      setMetaTag('name', 'twitter:image', ogImage);
      setMetaTag('name', 'twitter:card', 'summary_large_image');
    }

    let script = document.querySelector('#seo-schema');
    if (schema) {
      if (!script) {
        script = document.createElement('script');
        script.setAttribute('id', 'seo-schema');
        script.setAttribute('type', 'application/ld+json');
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(schema);
    } else if (script) {
      script.remove();
    }

    let breadcrumbScript = document.querySelector('#breadcrumb-schema');
    if (breadcrumbSchema) {
      if (!breadcrumbScript) {
        breadcrumbScript = document.createElement('script');
        breadcrumbScript.setAttribute('id', 'breadcrumb-schema');
        breadcrumbScript.setAttribute('type', 'application/ld+json');
        document.head.appendChild(breadcrumbScript);
      }
      breadcrumbScript.textContent = JSON.stringify(breadcrumbSchema);
    } else if (breadcrumbScript) {
      breadcrumbScript.remove();
    }

    return () => {
      undo.reverse().forEach((fn) => fn());
      if (script && document.head.contains(script)) script.remove();
      if (breadcrumbScript && document.head.contains(breadcrumbScript)) breadcrumbScript.remove();
    };
  }, [title, description, canonicalUrl, ogType, ogImage, schema, breadcrumbSchema, storeName]);
}