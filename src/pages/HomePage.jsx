import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import HeroSection from '../components/home/HeroSection';
import ProblemsSection from '../components/home/ProblemsSection';
import SystemSection from '../components/home/SystemSection';
import ResultsSection from '../components/home/ResultsSection';
import ProfileSection from '../components/home/ProfileSection';
import TribeSection from '../components/home/TribeSection';
import FaqAccordion from '../components/shared/FaqAccordion';
import { HOME_DATA } from '../data/home';

export default function HomePage({ route }) {
  const { faq } = HOME_DATA;
  return (
    <SiteLayout
      bodyClass={route.bodyClass}
      mainClass={route.mainClass}
      mainId={route.mainId}
      skipLink={route.skipLink}
    >
      <SeoHead
        title={route.title}
        description={route.description}
        path={route.path}
      />
      <HeroSection />
      <ProblemsSection />
      <SystemSection />
      <ResultsSection />
      <ProfileSection />
      <TribeSection />
      <FaqAccordion
        id={faq.id}
        headingId={faq.headingId}
        headingText={faq.headingText}
        groupName={faq.groupName}
        items={faq.items}
      />
    </SiteLayout>
  );
}
