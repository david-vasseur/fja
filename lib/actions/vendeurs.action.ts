"use server";

import { cookies } from "next/headers";
import { backendFetch, SESSION_COOKIE } from "@/lib/backend";
import { Vendeur } from "@/types/operation";

export type VendeurApiItem = Vendeur & {
  hasNir?: boolean;
  nirMasque?: string | null;
};

export type ActionResponse<T> =
  | { success: true; data: T }
  | { success: false; unauthorized: true; error: string }
  | { success: false; unauthorized?: false; error: string };

function describeNirPayload(payload: Record<string, unknown>): string {
  const nir = payload.nir;
  if (nir === undefined) {
    // Détecte si le formulaire envoie le numéro sous une autre clé
    const altKeys = Object.keys(payload).filter((k) =>
      /nir|secu|ss/i.test(k)
    );
    return altKeys.length > 0
      ? `absent (autres clés trouvées: ${altKeys.join(",")})`
      : "absent";
  }
  if (nir === null) return "null";
  if (typeof nir !== "string") return `type-invalide(${typeof nir})`;
  const trimmed = nir.trim();
  if (!trimmed) return "vide";
  if (trimmed.includes("•") || trimmed.includes("*")) return "masque";
  return `fourni(len=${trimmed.length})`;
}

async function handleApiError(
  context: string,
  err: unknown
): Promise<ActionResponse<never>> {
  const status = (err as { status?: number })?.status;
  const message =
    err instanceof Error
      ? err.message
      : "Erreur lors de la communication serveur.";

  console.error(
    `[vendeurs.action][${context}] ERREUR status=${status ?? "unknown"} | message="${message}"`
  );

  if (status === 401 || status === 403) {
    (await cookies()).delete(SESSION_COOKIE);
    return {
      success: false,
      unauthorized: true,
      error: "Session expirée ou empreinte invalide.",
    };
  }

  return { success: false, error: message };
}

export async function getVendeursAction(
  clientFp: string
): Promise<ActionResponse<VendeurApiItem[]>> {
  try {
    const data = await backendFetch<VendeurApiItem[]>("/vendeurs", {
      method: "GET",
      clientFp,
    });
    return { success: true, data };
  } catch (err) {
    return handleApiError("GET /vendeurs", err);
  }
}

export async function getVendeurContractDataAction(
  id: string,
  clientFp: string
): Promise<ActionResponse<Vendeur>> {
  console.log(`[vendeurs.action][CONTRAT] id=${id}`);
  try {
    const data = await backendFetch<Vendeur>(`/vendeurs/${id}/contrat-data`, {
      method: "GET",
      clientFp,
    });
    console.log(
      `[vendeurs.action][CONTRAT] OK id=${id} | nirPresent=${Boolean(
        (data as unknown as { nir?: string })?.nir
      )}`
    );
    return { success: true, data };
  } catch (err) {
    return handleApiError(`GET /vendeurs/${id}/contrat-data`, err);
  }
}

export async function createVendeurAction(
  payload: Omit<Vendeur, "id">,
  clientFp: string
): Promise<ActionResponse<VendeurApiItem>> {
  const record = payload as unknown as Record<string, unknown>;
  console.log(
    `[vendeurs.action][CREATE] keys=[${Object.keys(record).join(",")}] | nir=${describeNirPayload(record)}`
  );

  try {
    const data = await backendFetch<VendeurApiItem>("/vendeurs", {
      method: "POST",
      body: JSON.stringify(payload),
      clientFp,
    });
    console.log(
      `[vendeurs.action][CREATE] OK id=${data.id} | hasNir=${Boolean(data.hasNir)} | nirMasque=${data.nirMasque ?? "null"}`
    );
    return { success: true, data };
  } catch (err) {
    return handleApiError("POST /vendeurs", err);
  }
}

export async function updateVendeurAction(
  id: string,
  payload: Partial<Omit<Vendeur, "id">>,
  clientFp: string
): Promise<ActionResponse<VendeurApiItem>> {
  const record = payload as unknown as Record<string, unknown>;
  console.log(
    `[vendeurs.action][UPDATE] id=${id} | keys=[${Object.keys(record).join(",")}] | nir=${describeNirPayload(record)}`
  );

  try {
    const data = await backendFetch<VendeurApiItem>(`/vendeurs/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      clientFp,
    });
    console.log(
      `[vendeurs.action][UPDATE] OK id=${id} | hasNir=${Boolean(data.hasNir)} | nirMasque=${data.nirMasque ?? "null"}`
    );
    return { success: true, data };
  } catch (err) {
    return handleApiError(`PATCH /vendeurs/${id}`, err);
  }
}

export async function deleteVendeurAction(
  id: string,
  clientFp: string
): Promise<ActionResponse<{ ok: boolean }>> {
  console.log(`[vendeurs.action][DELETE] id=${id}`);
  try {
    const data = await backendFetch<{ ok: boolean }>(`/vendeurs/${id}`, {
      method: "DELETE",
      clientFp,
    });
    console.log(`[vendeurs.action][DELETE] OK id=${id}`);
    return { success: true, data };
  } catch (err) {
    return handleApiError(`DELETE /vendeurs/${id}`, err);
  }
}
