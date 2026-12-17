import { Link } from 'react-router-dom';
import { HOME_DATA } from '../../data/home';

export default function ProfileSection() {
  const { profile } = HOME_DATA;
  return (
    <section className="editorial shell profile-grid" id={profile.id} aria-labelledby={profile.headingId}>
      <figure className="editorial-portrait">
        <div className="editorial-portrait-frame editorial-dots">
          <img
            src={profile.image.src}
            width={profile.image.width}
            height={profile.image.height}
            alt={profile.image.alt}
            loading={profile.image.loading}
            decoding={profile.image.decoding}
          />
        </div>
        <figcaption>
          <strong>{profile.captionName}</strong> {profile.captionSuffix}
        </figcaption>
      </figure>
      <div className="profile-copy">
        <h2 id={profile.headingId}>{profile.headingText}</h2>
        {profile.paragraphs.map((text, idx) => (
          <p key={idx}>{text}</p>
        ))}
        <Link className="section-link" to={profile.storyLink.to}>
          {profile.storyLink.label} <span aria-hidden="true">{profile.storyLink.arrow}</span>
        </Link>
        <p className="profile-proof">
          {profile.proofItems.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </p>
      </div>
    </section>
  );
}
