import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocalizedPath } from '../i18n/useLocalizedPath';
import { MetaTags } from '../components/MetaTags';
import PageHero from '../components/PageHero';
import './ServicePage.css';

const centeredLeadServices = [
  'homeCare',
  'medicalAssistance',
  'nursingRehabilitation',
  'caregiverSupport',
  'postpartumSupport',
];

function ServicePage({ i18nKey, image, contactSubject, pathKey }) {
  const { t } = useTranslation();
  const pagePath = useLocalizedPath(pathKey);
  const contactsPath = useLocalizedPath('contacts');
  const carePath = useLocalizedPath('care');
  const hasCenteredLead = centeredLeadServices.includes(i18nKey);

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: t(`${i18nKey}.hero.title`),
    description: t(`${i18nKey}.seoDescription`),
    provider: {
      '@type': 'LocalBusiness',
      name: 'Kindness & Care',
      url: 'https://www.kindnesscare.pt',
    },
    areaServed: [
      { '@type': 'City', name: 'Braga' },
      { '@type': 'City', name: 'Porto' },
      { '@type': 'City', name: 'Viana do Castelo' },
    ],
    serviceType: t(`${i18nKey}.hero.title`),
  };

  return (
    <div className={`service-page${hasCenteredLead ? ' service-page-centered-lead' : ''}`}>
      <MetaTags
        title={t(`${i18nKey}.seoTitle`)}
        description={t(`${i18nKey}.seoDescription`)}
        url={pagePath}
        schema={schema}
      />

      <PageHero
        title={t(`${i18nKey}.hero.title`)}
        subtitle={t(`${i18nKey}.hero.subtitle`)}
      />

      <section className="page-section">
        <div className="page-shell page-split">
          <div className="page-prose">
            <p className="service-lead">{t(`${i18nKey}.content.description`)}</p>
          </div>
          <div className="page-split-media">
            <img loading="lazy" src={image} alt={t(`${i18nKey}.content.alt`)} />
          </div>
        </div>
      </section>

      <section className="page-cta-band">
        <div className="page-shell">
          <h2>{t('servicePage.cta.title')}</h2>
          <p>{t('servicePage.cta.text')}</p>
          <div className="service-cta-actions">
            <Link
              className="btn-primary"
              to={`${contactsPath}?assunto=${contactSubject}`}
            >
              {t('servicePage.cta.button')}
            </Link>
            <Link className="btn-secondary service-cta-secondary" to={carePath}>
              {t('servicePage.backToCare')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export default ServicePage;
