import './styles/site.css';
import './styles/page-layouts.css';
import './styles/editorial.css';
import './styles/company-pages.css';
import './styles/page-designs.css';
import './styles/press-coverage.css';
import './styles/press-media-kit.css';
import './styles/youtube.css';
import './styles/home-hero.css';
import './styles/site-motion.css';

import { Routes, Route } from 'react-router-dom';
import ScrollToTop from './components/layout/ScrollToTop';
import HomePage from './pages/HomePage';
import MyStoryPage from './pages/MyStoryPage';
import BooksPage from './pages/BooksPage';
import MissionPage from './pages/MissionPage';
import SocialsPage from './pages/SocialsPage';
import ArticlesPage from './pages/ArticlesPage';
import PodcastsPage from './pages/PodcastsPage';
import PressPage from './pages/PressPage';
import YouTubePage from './pages/YouTubePage';
import BusinessDevelopmentPage from './pages/BusinessDevelopmentPage';
import PersonalDevelopmentPage from './pages/PersonalDevelopmentPage';
import PlatformsPage from './pages/PlatformsPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import TermsOfServicePage from './pages/TermsOfServicePage';
import ContactPage from './pages/ContactPage';
import PlaceholderPage from './pages/PlaceholderPage';
import NotFoundPage from './pages/NotFoundPage';
import { ROUTES } from './data/routes';

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        {ROUTES.map((r) => {
          let element = <PlaceholderPage route={r} />;
          if (r.path === '/') element = <HomePage route={r} />;
          else if (r.path === '/my-story') element = <MyStoryPage route={r} />;
          else if (r.path === '/books') element = <BooksPage route={r} />;
          else if (r.path === '/mission') element = <MissionPage route={r} />;
          else if (r.path === '/socials') element = <SocialsPage route={r} />;
          else if (r.path === '/articles') element = <ArticlesPage route={r} />;
          else if (r.path === '/podcasts') element = <PodcastsPage route={r} />;
          else if (r.path === '/press') element = <PressPage route={r} />;
          else if (r.path === '/youtube') element = <YouTubePage route={r} />;
          else if (r.path === '/business-development') element = <BusinessDevelopmentPage route={r} />;
          else if (r.path === '/personal-development') element = <PersonalDevelopmentPage route={r} />;
          else if (r.path === '/platforms') element = <PlatformsPage route={r} />;
          else if (r.path === '/privacy-policy') element = <PrivacyPolicyPage route={r} />;
          else if (r.path === '/terms-of-service') element = <TermsOfServicePage route={r} />;
          else if (r.path === '/contact') element = <ContactPage route={r} />;
          return <Route key={r.path} path={r.path} element={element} />;
        })}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
