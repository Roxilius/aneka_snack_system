package com.anekasnack.master.model;

/** Request POST /outlets/{id}/approve — body opsional (API_CONTRACT §4.5). */
public record ApproveOutletRequest(
        String notes
) {
}
