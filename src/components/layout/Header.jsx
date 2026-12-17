import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BOOKING_URL, NAV_GROUPS } from '../../data/navigation';

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState(null);
  const [isDesktop, setIsDesktop] = useState(false);

  const menuRef = useRef(null);
  const navRef = useRef(null);
  const groupButtonRefs = useRef({});
  const { pathname } = useLocation();

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const syncDesktop = () => {
      setIsDesktop(mq.matches);
      setMobileOpen(false);
      setOpenGroup(null);
    };
    syncDesktop();
    mq.addEventListener('change', syncDesktop);
    return () => mq.removeEventListener('change', syncDesktop);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setOpenGroup(null);
  }, [pathname]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        navRef.current &&
        menuRef.current &&
        !navRef.current.contains(event.target) &&
        !menuRef.current.contains(event.target)
      ) {
        setMobileOpen(false);
        setOpenGroup(null);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (openGroup) {
        const prevGroup = openGroup;
        setOpenGroup(null);
        groupButtonRefs.current[prevGroup]?.focus();
      } else if (mobileOpen) {
        setMobileOpen(false);
        menuRef.current?.focus();
      }
    };

    document.addEventListener('click', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openGroup, mobileOpen]);

  const toggleMenu = () => {
    setMobileOpen((prev) => {
      const next = !prev;
      if (!next) setOpenGroup(null);
      return next;
    });
  };

  const toggleGroup = (id) => {
    setOpenGroup((prev) => (prev === id ? null : id));
  };

  return (
    <header className="header">
      <div className="header-inner shell">
        <Link className="brand" to="/" aria-label="Hello Kiran Sheth, home">
          <img
            className="brand-art"
            src="/assets/images/brand/hello-kiran-sheth.webp"
            width="600"
            height="600"
            alt=""
          />
        </Link>
        <a
          className="booking"
          href={BOOKING_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          Book a free call
        </a>
        <button
          ref={menuRef}
          className="menu-toggle"
          type="button"
          aria-label="Menu"
          aria-expanded={mobileOpen ? 'true' : 'false'}
          aria-controls="main-navigation"
          onClick={toggleMenu}
        >
          <span className="menu-icon" aria-hidden="true"></span>
        </button>
        <nav
          ref={navRef}
          className="navigation"
          id="main-navigation"
          aria-label="Main navigation"
          hidden={!isDesktop && !mobileOpen}
        >
          <ul className="nav-groups">
            {NAV_GROUPS.map((group) => {
              const expanded = openGroup === group.id;
              return (
                <li className="nav-group" key={group.id}>
                  <button
                    ref={(el) => {
                      groupButtonRefs.current[group.id] = el;
                    }}
                    className="group-toggle"
                    type="button"
                    aria-expanded={expanded ? 'true' : 'false'}
                    aria-controls={group.id}
                    onClick={() => toggleGroup(group.id)}
                  >
                    {group.label}
                  </button>
                  <ul className="subnav" id={group.id} hidden={!expanded}>
                    {group.links.map((link) => (
                      <li key={link.to}>
                        <Link
                          to={link.to}
                          aria-current={pathname === link.to ? 'page' : undefined}
                          onClick={() => {
                            setMobileOpen(false);
                            setOpenGroup(null);
                          }}
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
