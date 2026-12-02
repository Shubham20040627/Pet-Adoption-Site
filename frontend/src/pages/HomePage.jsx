import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Search, Sparkles, ArrowRight, ChevronLeft, ChevronRight, 
  ShieldCheck, Heart, Mail, Phone, MapPin, Send, CheckCircle2, 
  AlertCircle, Award, Users, Camera, Radio, X, PawPrint, Clock
} from 'lucide-react';
import { commonApi } from '../api/commonApi';
import { petsApi } from '../api/petsApi';
import '../styles/home.css';
import '../styles/about-contact.css';

const heroSlides = [
  {
    image: 'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?w=1800&auto=format&fit=crop&q=90',
    tag: 'Rescue Pets',
    caption: 'Gentle, Inquisitive & Looking for a Loving Forever Home',
  },
  {
    image: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?w=1800&auto=format&fit=crop&q=90',
    tag: 'Dogs & Puppies',
    caption: 'Bella & Friends • Playful & Loving Companions',
  },
  {
    image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=1800&auto=format&fit=crop&q=90',
    tag: 'Cats & Kittens',
    caption: 'Milo • Sweet Purrs & Warm Sunlit Cuddles',
  },
  {
    image: 'https://images.unsplash.com/photo-1552053831-71594a27632d?w=1800&auto=format&fit=crop&q=90',
    tag: 'Golden Companions',
    caption: 'Buddy • Loyal, Friendly & Golden-Hearted',
  },
  {
    image: 'https://images.unsplash.com/photo-1517849845537-4d257902454a?w=1800&auto=format&fit=crop&q=90',
    tag: 'Active Companions',
    caption: 'Luna • Agile, Smart & Ready For Adventures',
  },
];

const autotypeWords = [
  'Fam',
  'Best Friend',
  'Soulmate',
  'Companion',
];

const HomePage = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  // Autotype state
  const [wordIdx, setWordIdx] = useState(0);
  const [subIdx, setSubIdx] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  // Slider state
  const [currentSlide, setCurrentSlide] = useState(0);

  // Contact form state
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    subject: 'General Adoption Inquiry',
    message: '',
  });
  const [contactLoading, setContactLoading] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(null);
  const [contactError, setContactError] = useState(null);

  // 1. Autotype Effect
  useEffect(() => {
    const currentWord = autotypeWords[wordIdx];

    if (!isDeleting && subIdx === currentWord.length) {
      const pauseTimer = setTimeout(() => setIsDeleting(true), 2000);
      return () => clearTimeout(pauseTimer);
    }

    if (isDeleting && subIdx === 0) {
      setIsDeleting(false);
      setWordIdx((prev) => (prev + 1) % autotypeWords.length);
      return;
    }

    const typeTimer = setTimeout(() => {
      setSubIdx((prev) => prev + (isDeleting ? -1 : 1));
    }, isDeleting ? 45 : 110);

    return () => clearTimeout(typeTimer);
  }, [subIdx, isDeleting, wordIdx]);

  // 2. Sliding Images Carousel Effect (Right-to-Left)
  useEffect(() => {
    const slideTimer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
    }, 2800);
    return () => clearInterval(slideTimer);
  }, []);

  const handleNextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
  };

  const handlePrevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/pets?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/pets');
    }
  };

  const handleContactChange = (e) => {
    setContactForm({ ...contactForm, [e.target.name]: e.target.value });
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setContactLoading(true);
    setContactError(null);
    setContactSuccess(null);

    try {
      const res = await commonApi.sendContactMessage(contactForm);
      setContactSuccess(res.message || 'Thank you! Your message was received and saved in MongoDB.');
      setContactForm({
        name: '',
        email: '',
        subject: 'General Adoption Inquiry',
        message: '',
      });
    } catch (err) {
      setContactError(err.response?.data?.error || 'Failed to submit message.');
    } finally {
      setContactLoading(false);
    }
  };

  // Found Pet form state (Community Rescue & Stray Intake)
  const [foundForm, setFoundForm] = useState({
    species: 'Dog',
    pet_name: '',
    urgency: 'Safe & Contained',
    location_found: '',
    description: '',
    finder_name: '',
    finder_phone: '',
    finder_email: '',
  });
  const [foundImage, setFoundImage] = useState(null);
  const [foundImagePreview, setFoundImagePreview] = useState(null);
  const [foundLoading, setFoundLoading] = useState(false);
  const [foundSuccess, setFoundSuccess] = useState(null);
  const [foundError, setFoundError] = useState(null);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setFoundImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setFoundImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFoundSubmit = async (e) => {
    e.preventDefault();
    if (!foundForm.location_found.trim()) {
      setFoundError('Please specify the location or landmark where the animal was found.');
      return;
    }
    if (!foundForm.finder_phone.trim()) {
      setFoundError('Please provide your phone number so local shelters can contact you.');
      return;
    }

    setFoundLoading(true);
    setFoundError(null);
    setFoundSuccess(null);

    try {
      const data = new FormData();
      data.append('species', foundForm.species);
      data.append('pet_name', foundForm.pet_name);
      data.append('urgency', foundForm.urgency);
      data.append('location_found', foundForm.location_found);
      data.append('description', foundForm.description);
      data.append('finder_name', foundForm.finder_name);
      data.append('finder_phone', foundForm.finder_phone);
      data.append('finder_email', foundForm.finder_email);
      if (foundImage) {
        data.append('image', foundImage);
      }

      const res = await petsApi.reportFoundPet(data);
      setFoundSuccess({
        message: res.message || res.detail || 'Found pet reported successfully! Alert broadcasted to all local shelters.',
        reportId: res.report?.id,
        sheltersNotified: res.shelters_notified || 1,
      });
      // reset form
      setFoundForm({
        species: 'Dog',
        pet_name: '',
        urgency: 'Safe & Contained',
        location_found: '',
        description: '',
        finder_name: '',
        finder_phone: '',
        finder_email: '',
      });
      setFoundImage(null);
      setFoundImagePreview(null);
    } catch (err) {
      console.error('Failed to report found pet:', err);
      setFoundError(err.response?.data?.detail || err.response?.data?.error || 'Failed to submit report. Please check your inputs and try again.');
    } finally {
      setFoundLoading(false);
    }
  };

  const scrollToReport = () => {
    document.getElementById('report-found')?.scrollIntoView({ behavior: 'smooth' });
  };

  const typedText = autotypeWords[wordIdx].substring(0, subIdx);

  return (
    <div>
      {/* ================= 1. HOME SECTION (HERO SLIDER) ================= */}
      <section id="home" className="hero-section">
        {/* Full-bleed Background Slider Images sliding from right to left */}
        <div className="hero-bg-slider">
          <div
            className="hero-bg-track"
            style={{
              width: `${heroSlides.length * 100}%`,
              transform: `translateX(-${currentSlide * (100 / heroSlides.length)}%)`,
            }}
          >
            {heroSlides.map((slide, idx) => (
              <div
                key={idx}
                className="hero-bg-slide"
                style={{ width: `${100 / heroSlides.length}%` }}
              >
                <img
                  src={slide.image}
                  alt={slide.caption}
                  className="hero-bg-image"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Soft Vignette / Gradient Overlay for optimal contrast */}
        <div className="hero-bg-overlay" />

        {/* Foreground Content positioned cleanly over the full sliding background */}
        <div className="container hero-foreground">
          <div className="hero-content-box">
            <h1 className="hero-title-main">
              Find Your <br />
              <span className="hero-highlight-word">{typedText}</span>
              <span className="cursor-blink-light">|</span> <br />
              Give Them a Forever Home.
            </h1>

            <p className="hero-subtitle-main">
              PawConnect connects loving families with rescue pets in verified shelters.
              Explore available dogs, cats, rabbits, and birds ready to bring joy and warmth
              into your home.
            </p>

            {/* Call to Action Buttons matching screenshot */}
            <div className="hero-actions-row">
              <Link to="/pets" className="hero-btn-primary">
                <span>Browse Available Pets</span>
                <ArrowRight size={17} />
              </Link>
              <button
                type="button"
                className="hero-btn-glass"
                onClick={scrollToReport}
                style={{ cursor: 'pointer' }}
              >
                <span>Report Found Pet</span>
              </button>
            </div>
          </div>

          {/* Bottom Right Slide Indicators matching screenshot */}
          <div className="hero-bottom-slider-nav">
            <div className="hero-slider-divider" />
            <div className="hero-slider-dots">
              {heroSlides.map((_, dotIdx) => (
                <button
                  key={dotIdx}
                  type="button"
                  className={`hero-slider-dot ${dotIdx === currentSlide ? 'active' : ''}`}
                  onClick={() => setCurrentSlide(dotIdx)}
                  aria-label={`Slide ${dotIdx + 1}`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================= 2. COMMUNITY RESCUE & FOUND PET INTAKE SECTION ================= */}
      <section id="report-found" className="rescue-report-section">
        <div className="container">
          <div className="rescue-report-header">
            <span className="rescue-badge-pill">
              <PawPrint size={14} /> Community Rescue Intake
            </span>
            <h2 className="rescue-report-title">
              Found a Stray or Lost Pet?
            </h2>
            <p className="rescue-report-subtitle">
              Report a wandering, lost, or found animal to local rescue shelters. No account required—our verified partner shelters receive your report in real time to coordinate intake, medical attention, and safe shelter.
            </p>
          </div>

          <div className="rescue-card-container">
            {foundSuccess ? (
              <div className="rescue-success-box">
                <div className="rescue-success-icon-wrap">
                  <CheckCircle2 size={40} />
                </div>
                <h3 className="rescue-success-title">Rescue Alert Broadcasted!</h3>
                <p className="rescue-success-desc">
                  Your report has been successfully sent to all verified partner shelters. As soon as a shelter accepts and claims the pet into their care registry, they will reach out to you directly at <strong>{foundForm.finder_phone || 'your phone number'}</strong>.
                </p>
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setFoundSuccess(null);
                      setFoundError(null);
                    }}
                  >
                    + Report Another Pet
                  </button>
                  <Link to="/pets" className="btn btn-secondary">
                    Browse Adoptable Pets <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleFoundSubmit} className="rescue-form-grid">
                {/* Left Column: Photo Upload & Rescue Tips */}
                <div className="rescue-upload-col">
                  <div className="rescue-form-group">
                    <label className="rescue-label">Pet Photo (Optional)</label>
                    {foundImagePreview ? (
                      <div className="rescue-preview-box">
                        <img
                          src={foundImagePreview}
                          alt="Found pet preview"
                          className="rescue-preview-img"
                        />
                        <button
                          type="button"
                          className="rescue-preview-remove-btn"
                          onClick={() => {
                            setFoundImage(null);
                            setFoundImagePreview(null);
                          }}
                          title="Remove photo"
                        >
                          <X size={18} />
                        </button>
                      </div>
                    ) : (
                      <label className="rescue-dropzone">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageChange}
                          style={{ display: 'none' }}
                        />
                        <div style={{
                          width: '56px',
                          height: '56px',
                          borderRadius: '50%',
                          background: '#E8F5EE',
                          color: '#0E3628',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          margin: '0 auto 1rem auto'
                        }}>
                          <Camera size={26} />
                        </div>
                        <div style={{ fontWeight: '700', color: '#0E3628', fontSize: '1rem', marginBottom: '0.25rem' }}>
                          Upload Pet Photo
                        </div>
                        <div style={{ color: '#72887F', fontSize: '0.85rem' }}>
                          Drag &amp; drop or click to browse (PNG, JPG, WebP)
                        </div>
                      </label>
                    )}
                  </div>

                  {/* Immediate Rescue Safety Guide */}
                  <div className="rescue-tips-card">
                    <div className="rescue-tips-title">
                      <ShieldCheck size={18} color="#15803D" />
                      <span>Immediate Safety Advice</span>
                    </div>
                    <ul className="rescue-tips-list">
                      <li>Assess your safety first. Approach timid or nervous animals slowly and quietly.</li>
                      <li>Check for a collar, tag, or phone number written on the pet's gear.</li>
                      <li>Offer clean water. Avoid feeding rich food if the pet might need emergency surgery or medical care.</li>
                    </ul>
                  </div>
                </div>

                {/* Right Column: Information & Finder Contact */}
                <div className="rescue-fields-col">
                  {foundError && (
                    <div style={{
                      background: '#F1F5F9',
                      border: '1px solid #CBD5E1',
                      borderRadius: '12px',
                      padding: '0.85rem 1.2rem',
                      color: '#0F172A',
                      fontSize: '0.9rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem'
                    }}>
                      <AlertCircle size={18} color="#D97706" />
                      <span>{foundError}</span>
                    </div>
                  )}

                  {/* Species Selector */}
                  <div className="rescue-form-group">
                    <label className="rescue-label">Species / Animal Type</label>
                    <div className="rescue-species-pills">
                      {[
                        { label: '🐕 Dog', val: 'Dog' },
                        { label: '🐈 Cat', val: 'Cat' },
                        { label: '🐶 Puppy', val: 'Puppy' },
                        { label: '🐱 Kitten', val: 'Kitten' },
                        { label: '🐦 Bird', val: 'Bird' },
                        { label: '🐾 Other', val: 'Other' },
                      ].map((item) => (
                        <button
                          key={item.val}
                          type="button"
                          className={`rescue-species-pill ${foundForm.species === item.val ? 'active' : ''}`}
                          onClick={() => setFoundForm({ ...foundForm, species: item.val })}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Urgency Level */}
                  <div className="rescue-form-group">
                    <label className="rescue-label">Condition &amp; Urgency Level</label>
                    <div className="rescue-urgency-pills">
                      <button
                        type="button"
                        className={`rescue-urgency-pill ${foundForm.urgency === 'Injured / Medical Emergency' ? 'active' : ''}`}
                        onClick={() => setFoundForm({ ...foundForm, urgency: 'Injured / Medical Emergency' })}
                      >
                        Injured / Medical
                      </button>
                      <button
                        type="button"
                        className={`rescue-urgency-pill ${foundForm.urgency === 'Stray / Wandering' ? 'active' : ''}`}
                        onClick={() => setFoundForm({ ...foundForm, urgency: 'Stray / Wandering' })}
                      >
                        Stray / Wandering
                      </button>
                      <button
                        type="button"
                        className={`rescue-urgency-pill ${foundForm.urgency === 'Safe & Contained' ? 'active' : ''}`}
                        onClick={() => setFoundForm({ ...foundForm, urgency: 'Safe & Contained' })}
                      >
                        Safe &amp; Contained
                      </button>
                    </div>
                  </div>

                  {/* Location Found */}
                  <div className="rescue-form-group">
                    <label className="rescue-label">
                      Location / Landmark Found <span style={{ color: '#164E3A' }}>*</span>
                    </label>
                    <div className="rescue-input-wrapper">
                      <MapPin size={17} className="rescue-input-icon" />
                      <input
                        type="text"
                        className="rescue-input"
                        placeholder="e.g. Corner of Sector 14 Park, near Metro Station"
                        value={foundForm.location_found}
                        onChange={(e) => setFoundForm({ ...foundForm, location_found: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  {/* Pet Name / Identifier */}
                  <div className="rescue-form-group">
                    <label className="rescue-label">Pet Identifier / Temporary Name (Optional)</label>
                    <div className="rescue-input-wrapper">
                      <PawPrint size={17} className="rescue-input-icon" />
                      <input
                        type="text"
                        className="rescue-input"
                        placeholder="e.g. Golden Retriever cross, Friendly Tabby"
                        value={foundForm.pet_name}
                        onChange={(e) => setFoundForm({ ...foundForm, pet_name: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Description & Distinguishing Marks */}
                  <div className="rescue-form-group">
                    <label className="rescue-label">Distinguishing Features &amp; Current Situation</label>
                    <textarea
                      className="rescue-textarea"
                      placeholder="Describe color patterns, collar/tag details, behavior (friendly, scared), or specific place where animal is sheltered..."
                      value={foundForm.description}
                      onChange={(e) => setFoundForm({ ...foundForm, description: e.target.value })}
                    />
                  </div>

                  {/* Finder Contact Details */}
                  <div className="rescue-contact-row">
                    <div className="rescue-form-group">
                      <label className="rescue-label">Your Name</label>
                      <div className="rescue-input-wrapper">
                        <Users size={17} className="rescue-input-icon" />
                        <input
                          type="text"
                          className="rescue-input"
                          placeholder="Your full name"
                          value={foundForm.finder_name}
                          onChange={(e) => setFoundForm({ ...foundForm, finder_name: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="rescue-form-group">
                      <label className="rescue-label">
                        Your Phone Number <span style={{ color: '#164E3A' }}>*</span>
                      </label>
                      <div className="rescue-input-wrapper">
                        <Phone size={17} className="rescue-input-icon" />
                        <input
                          type="tel"
                          className="rescue-input"
                          placeholder="e.g. +91 98765 43210"
                          value={foundForm.finder_phone}
                          onChange={(e) => setFoundForm({ ...foundForm, finder_phone: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    className="rescue-submit-btn"
                    disabled={foundLoading}
                  >
                    {foundLoading ? 'Broadcasting Alert to Shelters...' : 'Broadcast Rescue Alert to Shelters'}
                  </button>
                  <p style={{ fontSize: '0.78rem', color: '#72887F', textAlign: 'center', margin: '0.2rem 0 0 0' }}>
                    Free public community service. No sign-up required. Sent directly to local shelter portals.
                  </p>
                </div>
              </form>
            )}

            {/* Network Reassurance Ribbon */}
            <div className="rescue-network-ribbon">
              <span className="rescue-network-item">
                <CheckCircle2 size={16} color="#15803D" /> Free Community Service
              </span>
              <span className="rescue-network-item">
                <CheckCircle2 size={16} color="#15803D" /> No Sign-Up or Login Required
              </span>
              <span className="rescue-network-item">
                <CheckCircle2 size={16} color="#15803D" /> Real-Time Shelter Broadcast
              </span>
              <span className="rescue-network-item">
                <CheckCircle2 size={16} color="#15803D" /> Single-Custody Shelter Claim
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ================= 3. ABOUT SECTION ================= */}
      <section id="about" className="section" style={{ backgroundColor: '#FFFFFF' }}>
        <div className="container" style={{ maxWidth: '1000px' }}>
          <div className="section-header">
            <span className="section-subtitle">Our Purpose</span>
            <h2 className="section-title">About PawConnect</h2>
            <p className="section-desc">
              Every rescue animal deserves a safe, caring, and loving forever home. We connect ethical adopters with authorized local animal shelters.
            </p>
          </div>

          <div className="grid-2" style={{ alignItems: 'center', gap: '3rem', marginBottom: '3.5rem' }}>
            <div>
              <h3 style={{ color: 'var(--color-primary)', marginBottom: '1rem', fontSize: '1.75rem' }}>
                Connecting Compassion with Rescue Animals
              </h3>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '1rem' }}>
                Millions of healthy, affectionate pets end up in shelters every year due to lifestyle changes, relocations, or lack of pet care awareness.
              </p>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '1.5rem' }}>
                PawConnect eliminates obstacles through transparent medical histories, educational readiness checks, and our custom rule-based <strong>PawMatch</strong> algorithm.
              </p>
              <Link to="/pets" className="btn btn-primary">
                Explore Available Pets <ArrowRight size={16} />
              </Link>
            </div>

            <div>
              <img
                src="https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=800&auto=format&fit=crop"
                alt="Rescue animal companions"
                style={{ borderRadius: 'var(--radius-xl)', boxShadow: 'var(--shadow-lg)', width: '100%' }}
              />
            </div>
          </div>

          {/* Three Core Pillars */}
          <div className="values-grid">
            <div className="value-card">
              <div className="value-icon-box">
                <ShieldCheck size={26} />
              </div>
              <h4 style={{ color: 'var(--color-primary)', marginBottom: '0.5rem', fontSize: '1.15rem' }}>
                100% Verified Shelters
              </h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.6 }}>
                Every listed rescue partner is authorized, guaranteeing proper medical checks and humane care standards.
              </p>
            </div>

            <div className="value-card">
              <div className="value-icon-box">
                <Sparkles size={26} color="var(--color-accent)" />
              </div>
              <h4 style={{ color: 'var(--color-primary)', marginBottom: '0.5rem', fontSize: '1.15rem' }}>
                Smart PawMatch Engine
              </h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.6 }}>
                Our rule-based quiz analyzes lifestyle, housing, and activity preferences with transparent explanations.
              </p>
            </div>

            <div className="value-card">
              <div className="value-icon-box">
                <Heart size={26} color="#EF4444" fill="#EF4444" />
              </div>
              <h4 style={{ color: 'var(--color-primary)', marginBottom: '0.5rem', fontSize: '1.15rem' }}>
                Real-Time Tracking
              </h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.6 }}>
                Follow adoption progression with visual multi-stage status trackers and MongoDB-backed records.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= 3. CONTACT SECTION ================= */}
      <section id="contact" className="section" style={{ backgroundColor: 'var(--bg-alt)' }}>
        <div className="container" style={{ maxWidth: '1000px' }}>
          <div className="section-header">
            <span className="section-subtitle">Get in Touch</span>
            <h2 className="section-title">Contact PawConnect</h2>
            <p className="section-desc">
              Have questions regarding pet adoption or shelter partner registration? Send us a message below.
            </p>
          </div>

          <div className="contact-grid">
            {/* Left: Contact Info */}
            <div className="contact-info-card">
              <h3 style={{ color: 'var(--color-primary)', marginBottom: '1.25rem' }}>
                Contact Information
              </h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '2rem' }}>
                Our adoption support team and shelter coordinators are here to assist you throughout the journey.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', backgroundColor: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)', boxShadow: 'var(--shadow-xs)' }}>
                    <Mail size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Email Inquiries</div>
                    <strong style={{ color: 'var(--color-primary)', fontSize: '0.95rem' }}>support@pawconnect.org</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', backgroundColor: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)', boxShadow: 'var(--shadow-xs)' }}>
                    <Phone size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Helpline Phone</div>
                    <strong style={{ color: 'var(--color-primary)', fontSize: '0.95rem' }}>+1 (800) 555-PAWS (7297)</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', backgroundColor: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)', boxShadow: 'var(--shadow-xs)' }}>
                    <MapPin size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Campus Project Office</div>
                    <strong style={{ color: 'var(--color-primary)', fontSize: '0.95rem' }}>Department of CSE, B.Tech Campus</strong>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '2.5rem', padding: '1rem', backgroundColor: '#FFFFFF', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-primary-border)', fontSize: '0.85rem', color: 'var(--color-primary)' }}>
                <strong>MongoDB Live Storage:</strong> Inquiries submitted through this form are stored in the MongoDB <code>contact_messages</code> collection.
              </div>
            </div>

            {/* Right: Contact Form */}
            <div className="card" style={{ padding: '2.5rem', backgroundColor: '#FFFFFF' }}>
              <h3 style={{ color: 'var(--color-primary)', marginBottom: '0.5rem' }}>
                Send us a Message
              </h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                Fill in the details below and our team will get in touch.
              </p>

              {contactSuccess && (
                <div className="alert alert-success">
                  <CheckCircle2 size={18} />
                  <div>{contactSuccess}</div>
                </div>
              )}

              {contactError && (
                <div className="alert alert-error">
                  <AlertCircle size={18} />
                  <div>{contactError}</div>
                </div>
              )}

              <form onSubmit={handleContactSubmit}>
                <div className="form-group">
                  <label className="form-label">Your Name *</label>
                  <input
                    type="text"
                    name="name"
                    className="form-input"
                    placeholder="e.g. Alex Morgan"
                    value={contactForm.name}
                    onChange={handleContactChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Email Address *</label>
                  <input
                    type="email"
                    name="email"
                    className="form-input"
                    placeholder="e.g. alex@example.com"
                    value={contactForm.email}
                    onChange={handleContactChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Subject</label>
                  <select
                    name="subject"
                    className="form-select"
                    value={contactForm.subject}
                    onChange={handleContactChange}
                  >
                    <option value="General Adoption Inquiry">General Adoption Inquiry</option>
                    <option value="Shelter Partnership Request">Shelter Partnership Request</option>
                    <option value="Application Follow-up">Application Follow-up</option>
                    <option value="Technical or Website Feedback">Technical or Website Feedback</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Your Message *</label>
                  <textarea
                    name="message"
                    className="form-textarea"
                    placeholder="Write your questions or message here..."
                    value={contactForm.message}
                    onChange={handleContactChange}
                    rows={4}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-lg"
                  style={{ width: '100%', marginTop: '0.5rem' }}
                  disabled={contactLoading}
                >
                  {contactLoading ? 'Saving to MongoDB...' : (
                    <>
                      <Send size={18} /> Send Message
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
