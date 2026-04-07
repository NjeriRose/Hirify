import { body, validationResult, ValidationChain } from 'express-validator';
import { Request, Response, NextFunction } from 'express';

export const validate = (validations: ValidationChain[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    await Promise.all(validations.map(validation => validation.run(req)));

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    res.status(400).json({ 
      success: false, 
      errors: errors.array() 
    });
  };
};

export const scrapeValidation = [
  body('userId').isString().notEmpty().withMessage('User ID is required.'),
  body('preferences').isObject().optional().withMessage('Preferences must be an object.')
];

export const linkedinImportValidation = [
  body('profileUrl').isURL().withMessage('A valid LinkedIn profile URL is required.')
];

export const autoApplyValidation = [
  body('user').isObject().notEmpty().withMessage('User info is required.'),
  body('user.displayName').isString().notEmpty().withMessage('User display name is required.'),
  body('user.email').isEmail().withMessage('A valid user email is required.'),
  body('job').isObject().notEmpty().withMessage('Job info is required.'),
  body('job.title').isString().notEmpty().withMessage('Job title is required.'),
  body('job.company').isString().notEmpty().withMessage('Job company is required.'),
  body('job.applyLink').isURL().withMessage('A valid job apply link is required.')
];

export const notificationValidation = [
  body('type').isIn(['email', 'whatsapp']).withMessage('Notification type must be either email or whatsapp.'),
  body('message').isString().notEmpty().withMessage('Message is required.'),
  body('to').optional().isEmail().withMessage('A valid email address is required for email notifications.'),
  body('phone').optional().isString().withMessage('A valid phone number is required for WhatsApp notifications.')
];
