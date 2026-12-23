const Joi = require('joi');

const schema = Joi.object({
  firstName: Joi.string().required(),
  lastName: Joi.string().required(),
  email: Joi.string().allow('', null),
  phone: Joi.string().allow('', null),
  company: Joi.string().allow('', null),
  jobTitle: Joi.string().allow('', null),
  address: Joi.string().allow('', null),
  country: Joi.string().allow('', null),
  status: Joi.string().valid(
    'new',
    'contacted',
    'qualified',
    'proposal',
    'negotiation',
    'won',
    'lost',
    'reached',
    'interested',
    'not interested'
  ),
  estimatedValue: Joi.number().min(0),
  score: Joi.number().integer().min(0).max(100),
  tags: Joi.array().items(Joi.string()),
  nextFollowUp: Joi.date().iso().allow(null, ''),
  notes: Joi.string().allow('', null),
  source: Joi.string().allow('', null),
  enabled: Joi.boolean(),
});

module.exports = schema;

export {};
