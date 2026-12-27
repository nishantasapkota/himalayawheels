import { saveHotelAddonAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import {
  ADMIN_TABLE_BODY_CLASS,
  ADMIN_TABLE_HEAD_CLASS,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_SURFACE_CLASS,
  AdminCollapsibleCreate,
} from "@/components/admin/admin-ui";
import { HotelAddonFormFields } from "@/components/admin/hotel-addon-form-fields";
import { HotelAddonRowActions } from "@/components/admin/hotel-addon-row-actions";
import { Badge } from "@/components/ui/badge";
import { formatAud } from "@/lib/formatters";
import { listAdminHotelAddons } from "@/server/services/hotel-addon.service";

/** Hotel add-on setup on the Airport Transfers page: room types and extras per destination area. */
export async function HotelAddonSection() {
  const { hotels, areas } = await listAdminHotelAddons();
  const areaNames = new Map(areas.map((a) => [a.id, a.name]));
  const usedAreaIds = new Set(hotels.flatMap((h) => h.zoneIds));
  const freeAreas = areas.filter((a) => !usedAreaIds.has(a.id));

  return (
    <>
      <AdminCollapsibleCreate
        title="Add hotel add-on"
        description="Room types and extras customers can add to an airport pickup or round trip."
        triggerLabel="Add hotel add-on"
      >
        {freeAreas.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {areas.length === 0
              ? "Add a destination area first."
              : "Every destination area already has hotel rooms. Edit them in the table below."}
          </p>
        ) : (
          <AdminActionForm
            action={saveHotelAddonAction}
            submitLabel="Save hotel add-on"
            successMessage="Hotel add-on saved."
            resetOnSuccess
            className="max-w-3xl"
          >
            <HotelAddonFormFields idPrefix="new-hotel" areas={freeAreas} />
          </AdminActionForm>
        )}
      </AdminCollapsibleCreate>

      <section className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="border-b border-black/[0.05] px-6 py-4">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Hotel Add-on
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Rooms are charged per night, extras once per booking.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Areas</th>
                <th className="px-5 py-3.5 font-semibold">Rooms (per night)</th>
                <th className="px-5 py-3.5 font-semibold">Extras</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {hotels.map((hotel) => {
                const names = hotel.zoneIds.map((id) => areaNames.get(id) ?? "Removed area").join(", ");
                return (
                  <tr key={hotel.id} className={`${ADMIN_TABLE_ROW_CLASS} align-top`}>
                    <td className="max-w-64 px-5 py-3.5 font-medium text-foreground">{names}</td>
                    <td className="px-5 py-3.5 tabular-nums">
                      <ul className="space-y-0.5 whitespace-nowrap">
                        {hotel.roomTypes.map((room) => (
                          <li key={room.name}>
                            {room.name} · {formatAud(room.priceCents)}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-5 py-3.5 text-muted-foreground tabular-nums">
                      {hotel.extras.length > 0 ? (
                        <ul className="space-y-0.5 whitespace-nowrap">
                          {hotel.extras.map((extra) => (
                            <li key={extra.name}>
                              {extra.group ? `${extra.group}: ` : ""}
                              {extra.name} ·{" "}
                              {extra.priceCents === 0 ? "Free" : formatAud(extra.priceCents)}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        "None"
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={hotel.isActive ? "default" : "secondary"}>
                        {hotel.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <HotelAddonRowActions
                        hotel={{
                          id: hotel.id,
                          zoneIds: hotel.zoneIds,
                          roomTypes: hotel.roomTypes,
                          extras: hotel.extras,
                          isActive: hotel.isActive,
                        }}
                        areas={areas}
                        areaNames={names}
                      />
                    </td>
                  </tr>
                );
              })}
              {hotels.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">
                    No hotel rooms yet. Add them above.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
