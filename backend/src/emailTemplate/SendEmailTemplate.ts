const defaultBrand = () => process.env.COMPANY_NAME || 'CACAO ERP';

module.exports.SendInvoice = ({
  title,
  name = '',
  time = new Date(),
  brandName = defaultBrand(),
}: {
  title?: string;
  name?: string;
  time?: Date | string;
  brandName?: string;
}) => {
  const finalTitle = title || `Invoice from ${brandName}`;
  return `
    <div>
      <head data-id="__react-email-head">
        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
        <title>${finalTitle}</title>
      </head>
      <div id="__react-email-preview" style="display:none;overflow:hidden;line-height:1px;opacity:0;max-height:0;max-width:0">Your invoice - ${brandName}</div>
      <body data-id="__react-email-body">
        <h2 data-id="react-email-heading">${finalTitle}</h2>
        <hr data-id="react-email-hr" style="width:100%;border:none;border-top:1px solid #eaeaea" />
        <p data-id="react-email-text" style="font-size:14px;line-height:24px;margin:16px 0">Hello ${name},</p>
        <p data-id="react-email-text" style="font-size:14px;line-height:24px;margin:16px 0">Here&#x27;s the invoice you requested at ${time}.</p>
      </body>
    </div>
  `;
};

module.exports.SendQuote = ({
  title,
  name = '',
  time = new Date(),
  brandName = defaultBrand(),
}: {
  title?: string;
  name?: string;
  time?: Date | string;
  brandName?: string;
}) => {
  const finalTitle = title || `Quote from ${brandName}`;
  return `
    <div>
      <head data-id="__react-email-head">
        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
        <title>${finalTitle}</title>
      </head>
      <div id="__react-email-preview" style="display:none;overflow:hidden;line-height:1px;opacity:0;max-height:0;max-width:0">Your quote - ${brandName}</div>
      <body data-id="__react-email-body">
        <h2 data-id="react-email-heading">${finalTitle}</h2>
        <hr data-id="react-email-hr" style="width:100%;border:none;border-top:1px solid #eaeaea" />
        <p data-id="react-email-text" style="font-size:14px;line-height:24px;margin:16px 0">Hello ${name},</p>
        <p data-id="react-email-text" style="font-size:14px;line-height:24px;margin:16px 0">Here&#x27;s the quote you requested at ${time}.</p>
      </body>
    </div>
  `;
};

module.exports.SendOffer = ({
  title,
  name = '',
  time = new Date(),
  brandName = defaultBrand(),
}: {
  title?: string;
  name?: string;
  time?: Date | string;
  brandName?: string;
}) => {
  const finalTitle = title || `Document from ${brandName}`;
  return `
    <div>
      <head data-id="__react-email-head">
        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
        <title>${finalTitle}</title>
      </head>
      <div id="__react-email-preview" style="display:none;overflow:hidden;line-height:1px;opacity:0;max-height:0;max-width:0">Your document - ${brandName}</div>
      <body data-id="__react-email-body">
        <h2 data-id="react-email-heading">${finalTitle}</h2>
        <hr data-id="react-email-hr" style="width:100%;border:none;border-top:1px solid #eaeaea" />
        <p data-id="react-email-text" style="font-size:14px;line-height:24px;margin:16px 0">Hello ${name},</p>
        <p data-id="react-email-text" style="font-size:14px;line-height:24px;margin:16px 0">Here&#x27;s the document you requested at ${time}.</p>
      </body>
    </div>
  `;
};

module.exports.SendPaymentReceipt = ({
  title,
  name = '',
  time = new Date(),
  brandName = defaultBrand(),
}: {
  title?: string;
  name?: string;
  time?: Date | string;
  brandName?: string;
}) => {
  const finalTitle = title || `Payment Receipt from ${brandName}`;
  return `
    <div>
      <head data-id="__react-email-head">
        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
        <title>${finalTitle}</title>
      </head>
      <div id="__react-email-preview" style="display:none;overflow:hidden;line-height:1px;opacity:0;max-height:0;max-width:0">Your Payment Receipt - ${brandName}</div>
      <body data-id="__react-email-body">
        <h2 data-id="react-email-heading">${finalTitle}</h2>
        <hr data-id="react-email-hr" style="width:100%;border:none;border-top:1px solid #eaeaea" />
        <p data-id="react-email-text" style="font-size:14px;line-height:24px;margin:16px 0">Hello ${name},</p>
        <p data-id="react-email-text" style="font-size:14px;line-height:24px;margin:16px 0">Here&#x27;s the Payment Receipt you requested at ${time}.</p>
      </body>
    </div>
  `;
};

export {};
