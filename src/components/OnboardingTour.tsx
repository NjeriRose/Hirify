import React, { useEffect } from 'react';
import Shepherd from 'shepherd.js';
import { useNavigate, useLocation } from 'react-router-dom';

const OnboardingTour: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // Only run the tour if the user hasn't completed it yet
    const tourCompleted = localStorage.getItem('autojob_tour_completed');
    if (tourCompleted) return;

    const tour = new Shepherd.Tour({
      useModalOverlay: true,
      defaultStepOptions: {
        classes: 'shepherd-theme-custom shadow-2xl',
        scrollTo: { behavior: 'smooth', block: 'center' },
        cancelIcon: {
          enabled: true
        }
      }
    });

    tour.addStep({
      id: 'welcome',
      title: 'Welcome to AutoJob AI! 🚀',
      text: 'Let\'s take a quick tour of your new career command center. We\'ll show you how to automate your job search and land your dream role.',
      attachTo: {
        element: '#tour-logo',
        on: 'bottom'
      },
      buttons: [
        {
          text: 'Skip Tour',
          action: tour.cancel,
          classes: 'shepherd-button-secondary'
        },
        {
          text: 'Next',
          action: tour.next,
          classes: 'shepherd-button-primary'
        }
      ]
    });

    tour.addStep({
      id: 'dashboard',
      title: 'Your Dashboard',
      text: 'This is where you\'ll find the latest job listings tailored to your skills. You can also track your active applications here.',
      attachTo: {
        element: '#tour-dashboard',
        on: 'bottom'
      },
      buttons: [
        {
          text: 'Back',
          action: tour.back,
          classes: 'shepherd-button-secondary'
        },
        {
          text: 'Next',
          action: tour.next,
          classes: 'shepherd-button-primary'
        }
      ]
    });

    tour.addStep({
      id: 'search',
      title: 'Smart Search',
      text: 'Looking for something specific? Use our AI-powered search to filter by role, company, or location.',
      attachTo: {
        element: '#tour-search',
        on: 'bottom'
      },
      beforeShowPromise: () => {
        return new Promise((resolve) => {
          if (location.pathname !== '/') {
            navigate('/');
            setTimeout(resolve, 500);
          } else {
            resolve(true);
          }
        });
      },
      buttons: [
        {
          text: 'Back',
          action: tour.back,
          classes: 'shepherd-button-secondary'
        },
        {
          text: 'Next',
          action: tour.next,
          classes: 'shepherd-button-primary'
        }
      ]
    });

    tour.addStep({
      id: 'profile',
      title: 'Complete Your Profile',
      text: 'Upload your resume and let our AI extract your skills and experience. A complete profile means better job matches!',
      attachTo: {
        element: '#tour-profile',
        on: 'bottom'
      },
      buttons: [
        {
          text: 'Back',
          action: tour.back,
          classes: 'shepherd-button-secondary'
        },
        {
          text: 'Next',
          action: tour.next,
          classes: 'shepherd-button-primary'
        }
      ]
    });

    tour.addStep({
      id: 'resume-upload',
      title: 'AI Resume Parsing',
      text: 'Simply drag and drop your resume here. Our AI will handle the rest, populating your profile in seconds.',
      attachTo: {
        element: '#tour-resume-upload',
        on: 'top'
      },
      beforeShowPromise: () => {
        return new Promise((resolve) => {
          if (location.pathname !== '/profile') {
            navigate('/profile');
            setTimeout(resolve, 500);
          } else {
            resolve(true);
          }
        });
      },
      buttons: [
        {
          text: 'Back',
          action: tour.back,
          classes: 'shepherd-button-secondary'
        },
        {
          text: 'Next',
          action: tour.next,
          classes: 'shepherd-button-primary'
        }
      ]
    });

    tour.addStep({
      id: 'saved-jobs',
      title: 'Saved Opportunities',
      text: 'Found a job you like but not ready to apply? Save it for later and access it anytime from here.',
      attachTo: {
        element: '#tour-saved',
        on: 'bottom'
      },
      buttons: [
        {
          text: 'Back',
          action: tour.back,
          classes: 'shepherd-button-secondary'
        },
        {
          text: 'Finish',
          action: tour.complete,
          classes: 'shepherd-button-primary'
        }
      ]
    });

    tour.on('complete', () => {
      localStorage.setItem('autojob_tour_completed', 'true');
    });

    tour.on('cancel', () => {
      localStorage.setItem('autojob_tour_completed', 'true');
    });

    // Start the tour
    tour.start();

    return () => {
      tour.cancel();
    };
  }, [navigate, location.pathname]);

  return null;
};

export default OnboardingTour;
