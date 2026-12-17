import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import ExtractedTree from '../components/shared/ExtractedTree';
import { CONTACT_DATA } from '../data/contact';

export default function ContactPage({ route }) {
  const location = useLocation();
  const [topic, setTopic] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorText, setErrorText] = useState({});

  useEffect(() => {
    const raw = new URLSearchParams(location.search).get('topic')?.trim().slice(0, 120) || '';
    setTopic(raw);
  }, [location.search]);

  const handleInvalidCapture = (event) => {
    const field = event.target;
    if (!field?.name) return;
    const name = field.name;
    const msg = field.validationMessage;
    setFieldErrors((prev) => ({ ...prev, [name]: true }));
    setErrorText((prev) => ({ ...prev, [name]: msg }));
  };

  const handleFieldInput = (event) => {
    const field = event.target;
    const name = field?.name;
    if (!name || !fieldErrors[name]) return;
    const isValid = field.validity.valid;
    setErrorText((prev) => ({ ...prev, [name]: field.validationMessage }));
    if (isValid) {
      setFieldErrors((prev) => ({ ...prev, [name]: false }));
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const lines = [
      ['Name', fields.get('name')],
      ['Email', fields.get('email')],
      ['WhatsApp', fields.get('phone')],
      ['Institute', fields.get('institute')],
      ['Monthly revenue', fields.get('revenue')],
    ]
      .filter(([, value]) => value)
      .map(([label, value]) => `${label}: ${value}`);
    const subject = topic || 'Coaching institute inquiry';
    const body = `${lines.join('\r\n')}\r\n\r\n${fields.get('message') || ''}`;
    window.location.href = `${form.action}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const enhanceNode = (node, props) => {
    if (node.tag === 'form' && props.id === 'preview-inquiry') {
      return {
        props: {
          ...props,
          onInvalidCapture: handleInvalidCapture,
          onSubmit: handleSubmit,
        },
      };
    }

    if (node.tag === 'p' && props.id === 'inquiry-topic') {
      return {
        props: {
          ...props,
          hidden: !topic,
        },
        children: topic ? `Inquiry about ${topic}` : null,
      };
    }

    if ((node.tag === 'input' || node.tag === 'select' || node.tag === 'textarea') && props.name) {
      const name = props.name;
      const errId = `inquiry-error-${name}`;
      const isInvalid = !!fieldErrors[name];
      const hasSpan = name in errorText;
      const ControlTag = node.tag;

      const updatedProps = {
        ...props,
        'aria-invalid': isInvalid ? 'true' : undefined,
        'aria-describedby': isInvalid ? errId : undefined,
        onInput: handleFieldInput,
      };

      if (!hasSpan) {
        return { props: updatedProps };
      }

      const controlChildren = node.children
        ? node.children.map((ch, idx) => <ExtractedTree key={idx} node={ch} keyIndex={idx} />)
        : undefined;

      return {
        replace: (
          <>
            <ControlTag {...updatedProps}>{controlChildren}</ControlTag>
            <span id={errId} className="motion-field-error" hidden={!isInvalid}>
              {errorText[name]}
            </span>
          </>
        ),
      };
    }

    return null;
  };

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
      {CONTACT_DATA.sections.map((sec, idx) => (
        <ExtractedTree key={idx} node={sec} enhanceNode={enhanceNode} keyIndex={idx} />
      ))}
    </SiteLayout>
  );
}

