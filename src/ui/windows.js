import { createElement as h, Fragment, useEffect, useRef, useState } from 'react';
import { PORTFOLIO_DATA } from '../data/portfolio.js';

let zCounter = 60;
let windowsState = [];
const listeners = new Set();

function emit() {
  const snapshot = windowsState.map((w) => ({ ...w }));
  listeners.forEach((fn) => fn(snapshot));
}

export function subscribeWindows(fn) {
  listeners.add(fn);
  fn(windowsState.map((w) => ({ ...w })));
  return () => listeners.delete(fn);
}

export function initWindows() {
  return true;
}

function getWindowMeta(id) {
  if (id === 'experience') {
    return {
      title: 'Experience',
      breadcrumbs: [{ label: '~', id: null }, { label: 'Experience', id: 'experience' }],
      status: `${PORTFOLIO_DATA.experience.length} entries · ~/Desktop/Experience`,
    };
  }
  if (id === 'projects') {
    return {
      title: 'Projects',
      breadcrumbs: [{ label: '~', id: null }, { label: 'Projects', id: 'projects' }],
      status: `${PORTFOLIO_DATA.projects.length} folders · single-click to open`,
    };
  }
  if (id.startsWith('project:')) {
    const projId = id.slice('project:'.length);
    const proj = PORTFOLIO_DATA.projects.find((p) => p.id === projId);
    return {
      title: proj?.title ?? projId,
      breadcrumbs: [
        { label: '~', id: null },
        { label: 'Projects', id: 'projects' },
        { label: proj?.title ?? projId, id },
      ],
      status: proj?.path ?? `~/Desktop/Projects/${projId}`,
    };
  }
  if (id.startsWith('wip:')) {
    const wipId = id.slice('wip:'.length);
    const item = PORTFOLIO_DATA.upcoming?.find((u) => u.id === wipId);
    return {
      title: item?.title ?? 'Upcoming',
      breadcrumbs: [
        { label: '~', id: null },
        { label: 'In Progress', id: null },
        { label: item?.title ?? wipId, id },
      ],
      status: 'Work in progress',
    };
  }
  if (id === 'education') {
    return {
      title: 'Education',
      breadcrumbs: [{ label: '~', id: null }, { label: 'Education', id: 'education' }],
      status: `${PORTFOLIO_DATA.education.length} entries · ~/Desktop/Education`,
    };
  }
  if (id === 'skills') {
    return {
      title: 'Skills',
      breadcrumbs: [{ label: '~', id: null }, { label: 'Skills', id: 'skills' }],
      status: `${Object.keys(PORTFOLIO_DATA.skills).length} categories`,
    };
  }
  if (id === 'contact') {
    return {
      title: 'Contact',
      breadcrumbs: [{ label: '~', id: null }, { label: 'Contact', id: 'contact' }],
      status: PORTFOLIO_DATA.profile.email,
    };
  }
  if (id === 'updates') {
    return {
      title: 'Updates / Log',
      breadcrumbs: [{ label: '~', id: null }, { label: 'Updates.log', id: 'updates' }],
      status: `${PORTFOLIO_DATA.updates.length} entries · click to open`,
    };
  }
  if (id.startsWith('update:')) {
    const updId = id.slice('update:'.length);
    const entry = PORTFOLIO_DATA.updates.find((u) => u.id === updId);
    return {
      title: entry?.title ?? updId,
      breadcrumbs: [
        { label: '~', id: null },
        { label: 'Updates.log', id: 'updates' },
        { label: entry?.date ?? updId, id },
      ],
      status: `LinkedIn Update · ${entry?.date ?? ''}`,
    };
  }
  if (id === 'cv') {
    return {
      title: 'CV.pdf',
      breadcrumbs: [{ label: '~', id: null }, { label: 'CV.pdf', id: 'cv' }],
      status: './cv.pdf · Ready',
    };
  }
  return {
    title: id,
    breadcrumbs: [{ label: '~', id: null }, { label: id, id }],
    status: id,
  };
}

export function openWindow(id) {
  if (!id) return;
  const existing = windowsState.find((w) => w.id === id);
  zCounter += 1;
  if (existing) {
    windowsState = windowsState.map((w) =>
      w.id === id ? { ...w, minimized: false, z: zCounter } : w
    );
    emit();
    return;
  }

  const count = windowsState.length;
  const isWide = id === 'cv' || id.startsWith('update:');
  const isWip = id.startsWith('wip:');
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const width = isWide ? Math.min(720, vw - 40) : isWip ? Math.min(460, vw - 40) : Math.min(560, vw - 40);
  const height = isWide ? Math.min(540, vh - 140) : isWip ? 270 : 420;
  const baseX = Math.max(20, Math.round((vw - width) / 2) - 36 + (count % 6) * 28);
  const baseY = Math.max(20, Math.round((vh - height) / 2) - 48 + (count % 6) * 28);

  const meta = getWindowMeta(id);
  windowsState = [
    ...windowsState,
    {
      id,
      ...meta,
      x: Math.min(baseX, Math.max(20, vw - width - 20)),
      y: Math.min(baseY, Math.max(20, vh - height - 96)),
      width,
      z: zCounter,
      minimized: false,
      maximized: false,
      statusOverride: null,
    },
  ];
  emit();
}

export function focusWindow(id) {
  zCounter += 1;
  windowsState = windowsState.map((w) =>
    w.id === id ? { ...w, z: zCounter, minimized: false } : w
  );
  emit();
}

export function minimizeWindow(id) {
  windowsState = windowsState.map((w) =>
    w.id === id ? { ...w, minimized: true } : w
  );
  emit();
}

export function toggleMaximizeWindow(id) {
  zCounter += 1;
  windowsState = windowsState.map((w) =>
    w.id === id ? { ...w, maximized: !w.maximized, z: zCounter } : w
  );
  emit();
}

export function closeWindow(id) {
  windowsState = windowsState.filter((w) => w.id !== id);
  emit();
}

export function closeTopWindow() {
  const visible = windowsState.filter((w) => !w.minimized);
  if (!visible.length) return false;
  const top = visible.reduce((a, b) => (b.z > a.z ? b : a));
  closeWindow(top.id);
  return true;
}

export function closeAllWindows() {
  windowsState = [];
  emit();
}

function moveWindow(id, x, y) {
  windowsState = windowsState.map((w) => (w.id === id ? { ...w, x, y } : w));
  emit();
}

function setWindowStatus(id, statusOverride) {
  windowsState = windowsState.map((w) =>
    w.id === id ? { ...w, statusOverride } : w
  );
  emit();
}

function getActiveSectionId(list) {
  const visible = list.filter((w) => !w.minimized);
  if (!visible.length) return null;
  const top = visible.reduce((a, b) => (b.z > a.z ? b : a));
  if (top.id.startsWith('project:')) return 'projects';
  if (top.id.startsWith('update:')) return 'updates';
  return top.id;
}

function isPdfPath(path) {
  return typeof path === 'string' && /\.pdf($|\?)/i.test(path);
}

function WindowBody({ win, onOpenLightbox }) {
  const { id } = win;

  if (id === 'experience') {
    const p = PORTFOLIO_DATA.profile;
    return h('div', { className: 'win-section' },
      h('div', { className: 'win-hero' },
        h('h3', null, p.name),
        h('p', { className: 'win-role' }, p.title),
        h('p', { className: 'win-meta' }, p.location)
      ),
      h('div', { className: 'win-list' },
        PORTFOLIO_DATA.experience.map((exp) =>
          h('div', { key: `${exp.title}-${exp.meta}`, className: 'win-file-card' },
            h('h4', null, exp.title),
            h('p', { className: 'win-meta' }, exp.meta),
            exp.companies
              ? h('p', { className: 'win-meta' }, `Companies: ${exp.companies}`)
              : null,
            h('p', null, exp.summary)
          )
        )
      )
    );
  }

  if (id === 'projects') {
    return h('div', { className: 'win-section' },
      h('div', { className: 'win-folder-grid' },
        PORTFOLIO_DATA.projects.map((proj) =>
          h('button', {
            key: proj.id,
            type: 'button',
            className: 'win-subfolder',
            onClick: () => openWindow(`project:${proj.id}`),
          },
            h('span', { className: 'win-folder-icon', 'aria-hidden': 'true' },
              h('span', { className: 'win-folder-tab' }),
              h('span', { className: 'win-folder-face' })
            ),
            h('span', { className: 'win-subfolder-name' }, proj.title),
            h('span', { className: 'win-subfolder-meta' }, proj.context)
          )
        )
      )
    );
  }

  if (id.startsWith('project:')) {
    const projId = id.slice('project:'.length);
    const proj = PORTFOLIO_DATA.projects.find((p) => p.id === projId);
    if (!proj) return h('p', null, 'Project not found.');
    return h('div', { className: 'win-section' },
      h('div', { className: 'win-project-head' },
        h('h3', null, proj.title),
        h('p', { className: 'win-meta' }, proj.context)
      ),
      h('div', { className: 'win-tags' },
        proj.stack.map((tech) => h('span', { key: tech, className: 'win-tag' }, tech))
      ),
      h('div', { className: 'win-pbt' },
        h('div', { className: 'win-pbt-row' },
          h('span', { className: 'win-label' }, 'PROBLEM'),
          h('p', null, proj.problem)
        ),
        h('div', { className: 'win-pbt-row' },
          h('span', { className: 'win-label' }, 'BUILD'),
          h('p', null, proj.build)
        ),
        h('div', { className: 'win-pbt-row' },
          h('span', { className: 'win-label' }, 'TAKEAWAY'),
          h('p', null, proj.takeaway)
        )
      ),
      proj.links.repo
        ? h('div', { className: 'win-actions' },
            h('a', {
              className: 'win-btn',
              href: proj.links.repo,
              target: '_blank',
              rel: 'noopener noreferrer',
            }, 'GitHub Repo')
          )
        : null
    );
  }

  if (id.startsWith('wip:')) {
    const wipId = id.slice('wip:'.length);
    const item = PORTFOLIO_DATA.upcoming?.find((u) => u.id === wipId);
    return h('div', { className: 'win-section win-wip' },
      h('h3', { className: 'win-wip-title' }, item?.title ?? 'Upcoming'),
      h('p', { className: 'win-wip-note' }, item?.note ?? 'Coming soon…'),
      h('div', { className: 'win-actions' },
        h('button', { type: 'button', className: 'win-btn', onClick: () => closeWindow(id) }, 'Close')
      )
    );
  }

  if (id === 'education') {
    return h('div', { className: 'win-section win-list' },
      PORTFOLIO_DATA.education.map((edu) =>
        h('div', { key: edu.title, className: 'win-file-card' },
          h('h4', null, edu.title),
          h('p', { className: 'win-meta' }, edu.period),
          h('p', null, edu.details)
        )
      )
    );
  }

  if (id === 'skills') {
    return h('div', { className: 'win-section win-list' },
      Object.entries(PORTFOLIO_DATA.skills).map(([group, items]) =>
        h('div', { key: group, className: 'win-block' },
          h('div', { className: 'win-label' }, group.toUpperCase()),
          h('div', { className: 'win-tags' },
            items.map((skill) => h('span', { key: skill, className: 'win-tag' }, skill))
          )
        )
      )
    );
  }

  if (id === 'updates') {
    const sorted = [...(PORTFOLIO_DATA.updates ?? [])].sort((a, b) =>
      (b.sortKey ?? b.date).localeCompare(a.sortKey ?? a.date)
    );
    return h('div', { className: 'win-section win-list' },
      sorted.map((entry) =>
        h('button', {
          key: entry.id,
          type: 'button',
          className: 'win-file-card win-update-card',
          onClick: () => openWindow(`update:${entry.id}`),
        },
          h('div', { className: 'win-label' }, entry.date),
          h('h4', null, entry.title),
          h('p', null, entry.summary)
        )
      )
    );
  }

  if (id.startsWith('update:')) {
    const updId = id.slice('update:'.length);
    const entry = PORTFOLIO_DATA.updates.find((u) => u.id === updId);
    if (!entry) return h('p', null, 'Update not found.');
    const attachments = Array.isArray(entry.attachments) ? entry.attachments : [];
    return h('div', { className: 'win-section' },
      h('div', { className: 'win-project-head' },
        h('div', { className: 'win-label' }, entry.date),
        h('h3', null, entry.title)
      ),
      h('p', { className: 'win-update-summary' }, entry.summary),
      attachments.length
        ? h('div', { className: 'win-attachments' },
            attachments.map((src, idx) =>
              isPdfPath(src)
                ? h('iframe', {
                    key: `${src}-${idx}`,
                    className: 'win-attachment-pdf',
                    src,
                    type: 'application/pdf',
                    title: `${entry.title} attachment`,
                  })
                : h('button', {
                    key: `${src}-${idx}`,
                    type: 'button',
                    className: 'win-attachment-btn',
                    onClick: () => onOpenLightbox?.(src, entry.title),
                    'aria-label': `Enlarge image from ${entry.title}`,
                  },
                    h('img', {
                      src,
                      alt: entry.title,
                      className: 'win-attachment-img',
                      loading: 'lazy',
                    })
                  )
            )
          )
        : null,
      h('div', { className: 'win-actions' },
        h('a', {
          className: 'win-btn',
          href: entry.url,
          target: '_blank',
          rel: 'noopener noreferrer',
        }, 'Read full post on LinkedIn ↗')
      )
    );
  }

  if (id === 'contact') {
    const p = PORTFOLIO_DATA.profile;
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(p.email);
        setWindowStatus(id, `Copied email: ${p.email}`);
      } catch {
        setWindowStatus(id, `Email: ${p.email}`);
      }
    };
    return h('div', { className: 'win-section win-list' },
      h('div', { className: 'win-file-card' },
        h('div', { className: 'win-label' }, 'EMAIL'),
        h('div', { className: 'win-contact-row' },
          h('code', null, p.email),
          h('button', { type: 'button', className: 'win-btn', onClick: handleCopy }, 'Copy email')
        )
      ),
      h('div', { className: 'win-file-card' },
        h('div', { className: 'win-label' }, 'LINKS'),
        h('div', { className: 'win-actions' },
          h('a', { className: 'win-btn', href: p.github, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub'),
          h('a', { className: 'win-btn win-btn-secondary', href: p.linkedin, target: '_blank', rel: 'noopener noreferrer' }, 'LinkedIn')
        )
      )
    );
  }

  if (id === 'cv') {
    return h('div', { className: 'win-cv' },
      h('div', { className: 'win-cv-bar' },
        h('a', { className: 'win-btn', href: './cv.pdf', target: '_blank', rel: 'noopener noreferrer' }, 'Open in new tab'),
        h('a', { className: 'win-btn win-btn-secondary', href: './cv.pdf', download: 'Agustina_Ciaponi_CV.pdf' }, 'Download PDF')
      ),
      h('iframe', {
        className: 'win-cv-frame',
        src: './cv.pdf',
        type: 'application/pdf',
        title: 'Agustina Ciaponi CV',
      },
        h('p', null,
          'Embedded PDF viewer unavailable. ',
          h('a', { href: './cv.pdf', target: '_blank', rel: 'noopener noreferrer' }, 'Open in new tab'),
          ' or ',
          h('a', { href: './cv.pdf', download: 'Agustina_Ciaponi_CV.pdf' }, 'Download PDF'),
          '.'
        )
      )
    );
  }

  return null;
}

export function WindowsLayer({ onActiveChange }) {
  const [list, setList] = useState([]);
  const [lightbox, setLightbox] = useState(null);
  const dragRef = useRef(null);

  useEffect(() => subscribeWindows((next) => {
    setList(next);
    onActiveChange?.(getActiveSectionId(next));
  }), [onActiveChange]);

  useEffect(() => {
    const onMove = (e) => {
      const d = dragRef.current;
      if (!d) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const nx = Math.max(8, Math.min(vw - 180, d.origX + (e.clientX - d.startX)));
      const ny = Math.max(8, Math.min(vh - 120, d.origY + (e.clientY - d.startY)));
      moveWindow(d.id, nx, ny);
    };
    const onUp = () => { dragRef.current = null; };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const visible = list.filter((w) => !w.minimized);

  return h(Fragment, null,
    list.length >= 2
      ? h('button', { type: 'button', className: 'win-close-all', onClick: closeAllWindows }, `Close all (${list.length})`)
      : null,
    h('div', { className: 'win-layer' },
      visible.map((win) =>
        h('section', {
          key: win.id,
          className: `retro-win${win.maximized ? ' is-maximized' : ''}`,
          style: win.maximized
            ? { zIndex: win.z }
            : { left: `${win.x}px`, top: `${win.y}px`, width: `${win.width}px`, zIndex: win.z },
          onPointerDown: () => focusWindow(win.id),
          'aria-label': win.title,
        },
          h('header', {
            className: 'win-titlebar',
            onPointerDown: (e) => {
              if (win.maximized || e.target.closest('button')) return;
              dragRef.current = {
                id: win.id,
                startX: e.clientX,
                startY: e.clientY,
                origX: win.x,
                origY: win.y,
              };
            },
          },
            h('nav', { className: 'win-breadcrumb', 'aria-label': 'Breadcrumb' },
              win.breadcrumbs.map((crumb, i) =>
                h('span', { key: `${crumb.label}-${i}`, className: 'win-crumb-wrap' },
                  i > 0 ? h('span', { className: 'win-crumb-sep' }, '/') : null,
                  crumb.id
                    ? h('button', { type: 'button', className: 'win-crumb', onClick: () => openWindow(crumb.id) }, crumb.label)
                    : h('span', { className: 'win-crumb-root' }, crumb.label)
                )
              )
            ),
            h('div', { className: 'win-controls' },
              h('button', { type: 'button', 'aria-label': `Minimize ${win.title}`, onClick: () => minimizeWindow(win.id) }, '_'),
              h('button', { type: 'button', 'aria-label': `Maximize ${win.title}`, onClick: () => toggleMaximizeWindow(win.id) }, '□'),
              h('button', { type: 'button', 'aria-label': `Close ${win.title}`, onClick: () => closeWindow(win.id) }, '×')
            )
          ),
          h('div', { className: 'win-body' },
            h(WindowBody, { win, onOpenLightbox: (src, alt) => setLightbox({ src, alt }) })
          ),
          h('footer', { className: 'win-statusbar' },
            h('span', null, win.statusOverride ?? win.status)
          )
        )
      )
    ),
    lightbox
      ? h('div', {
          className: 'win-lightbox',
          role: 'dialog',
          'aria-modal': 'true',
          onClick: () => setLightbox(null),
        },
          h('div', { className: 'win-lightbox-inner', onClick: (e) => e.stopPropagation() },
            h('button', {
              type: 'button',
              className: 'win-lightbox-close',
              onClick: () => setLightbox(null),
              'aria-label': 'Close image preview',
            }, '×'),
            h('img', { src: lightbox.src, alt: lightbox.alt })
          )
        )
      : null
  );
}
