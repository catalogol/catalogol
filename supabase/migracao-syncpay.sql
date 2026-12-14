-- Mensalidade também pode ser cobrada pela Sync Pay (Pix). O identificador da cobrança fica em mp_id.
alter table public.assinatura_pagamentos add column if not exists provedor text not null default 'mp';
