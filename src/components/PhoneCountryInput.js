import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { languageFromPathname } from '../i18n/language';
import { COUNTRY_DIAL_CODES, findCountryByCode } from '../data/countryDialCodes';
import './PhoneCountryInput.css';

function flagSrc(code) {
  return `https://flagcdn.com/w40/${code.toLowerCase()}.png`;
}

function PhoneCountryInput({
  id,
  name,
  value,
  countryCode,
  onCountryChange,
  onPhoneChange,
  placeholder,
  countryLabel,
  required = false,
}) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);
  const optionRefs = useRef(new Map());
  const listboxId = useId();

  const locale = languageFromPathname(pathname) === 'en' ? 'en-GB' : 'pt-PT';
  const regionNames = useMemo(
    () => new Intl.DisplayNames([locale], { type: 'region' }),
    [locale]
  );

  const selected = findCountryByCode(countryCode) || findCountryByCode('PT');

  const countries = useMemo(() => {
    const items = COUNTRY_DIAL_CODES.map((country) => ({
      ...country,
      label: regionNames.of(country.code) || country.code,
    }));
    items.sort((a, b) => {
      if (a.code === 'PT') return -1;
      if (b.code === 'PT') return 1;
      return a.label.localeCompare(b.label, locale);
    });
    return items;
  }, [locale, regionNames]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (country) =>
        country.label.toLowerCase().includes(q)
        || country.dialCode.includes(q)
        || country.code.toLowerCase().includes(q)
    );
  }, [countries, query]);

  useEffect(() => {
    const index = filtered.findIndex((country) => country.code === selected.code);
    setActiveIndex(index >= 0 ? index : 0);
  }, [filtered, selected.code]);

  useEffect(() => {
    if (!open) return undefined;
    searchRef.current?.focus();
    const onPointer = (event) => {
      if (!(event.target instanceof Element) || !rootRef.current?.contains(event.target)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const activeCountry = filtered[activeIndex];
    if (activeCountry) {
      optionRefs.current.get(activeCountry.code)?.scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeIndex, filtered]);

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    setQuery('');
    if (restoreFocus) triggerRef.current?.focus();
  };

  const selectCountry = (country) => {
    onCountryChange(country);
    closeMenu(true);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const country = filtered[activeIndex];
      if (country) selectCountry(country);
      return;
    }

    let next = activeIndex;
    if (event.key === 'ArrowDown') {
      next = filtered.length ? (activeIndex + 1) % filtered.length : 0;
    } else if (event.key === 'ArrowUp') {
      next = filtered.length ? (activeIndex - 1 + filtered.length) % filtered.length : 0;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = Math.max(filtered.length - 1, 0);
    } else {
      return;
    }
    event.preventDefault();
    setActiveIndex(next);
  };

  const activeCountry = filtered[activeIndex];
  const activeOptionId = activeCountry ? `${listboxId}-option-${activeCountry.code}` : undefined;

  return (
    <div className="phone-country-input" ref={rootRef}>
      <div className="phone-country-controls">
        <button
          type="button"
          ref={triggerRef}
          className="phone-country-trigger"
          aria-label={countryLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          onClick={() => (open ? closeMenu(true) : setOpen(true))}
        >
          <img
            className="phone-country-flag"
            src={flagSrc(selected.code)}
            alt=""
            width="20"
            height="15"
            loading="lazy"
          />
          <span className="phone-country-dial">{selected.dialCode}</span>
          <span className="phone-country-chevron" aria-hidden="true" />
        </button>

        <input
          type="tel"
          id={id}
          name={name}
          value={value}
          onChange={onPhoneChange}
          autoComplete="tel"
          required={required}
          aria-required={required}
          placeholder={placeholder}
        />
      </div>

      {open ? (
        <div className="phone-country-menu">
          <input
            ref={searchRef}
            type="search"
            role="combobox"
            className="phone-country-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder={countryLabel}
            aria-label={countryLabel}
            aria-expanded="true"
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
          />
          <div
            ref={listRef}
            role="listbox"
            id={listboxId}
            className="phone-country-list"
            aria-label={countryLabel}
          >
            {filtered.map((country, index) => (
              <div
                key={country.code}
                ref={(element) => {
                  if (element) optionRefs.current.set(country.code, element);
                  else optionRefs.current.delete(country.code);
                }}
                id={`${listboxId}-option-${country.code}`}
                role="option"
                aria-selected={index === activeIndex}
                className={[
                  'phone-country-option',
                  country.code === selected.code ? 'is-selected' : '',
                  index === activeIndex ? 'is-active' : '',
                ].filter(Boolean).join(' ')}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectCountry(country)}
              >
                <img
                  className="phone-country-flag"
                  src={flagSrc(country.code)}
                  alt=""
                  width="20"
                  height="15"
                  loading="lazy"
                />
                <span className="phone-country-name">{country.label}</span>
                <span className="phone-country-option-dial">{country.dialCode}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default PhoneCountryInput;
