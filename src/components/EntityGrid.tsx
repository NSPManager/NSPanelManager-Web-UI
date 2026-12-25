import {
  NSPanelRoomEntitiesPage_EntitySlot_EntityType,
  type NSPanelRoomEntitiesPage_EntitySlot,
} from "@/generated/src/proto/protobuf_nspanel";
import { sendToggleEntityFromEntitiesPage } from "@/services/commands";
import { useEntityPagesStore, useThermostatsStore } from "@/stores";
import { formatTemperature } from "@/utils/thermostat";
import { Thermometer } from "lucide-react";
import { cardBg, cardBorderShadow } from "@/styles";
import type { ReactNode } from "react";
import {
  BsFillQuestionOctagonFill,
  BsLightbulbFill,
  BsSpeakerFill,
  BsToggleOn,
} from "react-icons/bs";
import { TbWindow } from "react-icons/tb";
import { useNavigate } from "react-router-dom";

interface Props {
  EntityPageId: number;
}

const iconMap: Record<
  NSPanelRoomEntitiesPage_EntitySlot_EntityType,
  ReactNode
> = {
  [NSPanelRoomEntitiesPage_EntitySlot_EntityType.ENTITY_TYPE_BUTTON]: (
    <BsFillQuestionOctagonFill />
  ),
  [NSPanelRoomEntitiesPage_EntitySlot_EntityType.ENTITY_TYPE_LIGHT]: (
    <BsLightbulbFill size={22} />
  ),
  [NSPanelRoomEntitiesPage_EntitySlot_EntityType.ENTITY_TYPE_SCENE]: (
    <BsFillQuestionOctagonFill />
  ),
  [NSPanelRoomEntitiesPage_EntitySlot_EntityType.ENTITY_TYPE_SWITCH]: (
    <BsToggleOn size={22} />
  ),
  [NSPanelRoomEntitiesPage_EntitySlot_EntityType.ENTITY_TYPE_THERMOSTAT]: (
    <Thermometer size={22} />
  ),
  [NSPanelRoomEntitiesPage_EntitySlot_EntityType.ENTITY_TYPE_MEDIA_PLAYER]: (
    <BsSpeakerFill size={22} />
  ),
  [NSPanelRoomEntitiesPage_EntitySlot_EntityType.ENTITY_TYPE_COVER]: (
    <TbWindow size={22} />
  ),
  [NSPanelRoomEntitiesPage_EntitySlot_EntityType.ENTITY_TYPE_UNSPECIFIED]: (
    <BsFillQuestionOctagonFill />
  ),
  [NSPanelRoomEntitiesPage_EntitySlot_EntityType.UNRECOGNIZED]: (
    <BsFillQuestionOctagonFill />
  ),
};

function EntityGrid({ EntityPageId }: Props) {
  const navigate = useNavigate();

  const EntityPage = useEntityPagesStore((state) =>
    EntityPageId ? state.entityPages[EntityPageId] : undefined,
  );
  const totalEntities = EntityPage?.pageType || 8;
  //   const headerText = EntityPage?.headerText || undefined;
  const entities = EntityPage?.entities || [];

  const roomViewMap: Map<number, NSPanelRoomEntitiesPage_EntitySlot> =
    new Map();
  entities.forEach((entity) => {
    roomViewMap.set(entity.roomViewPosition, entity);
  });

  const roomEntities = Array.from(
    { length: totalEntities },
    (_, index) => index,
  );

  return (
    <div
      className={`grid grid-cols-2 h-full gap-1 md:gap-2 ${totalEntities === 4 ? "grid-rows-2" : totalEntities === 8 ? "grid-rows-4" : "grid-rows-6"}`}
    >
      {roomEntities.map((roomEntity) => {
        const entity = roomViewMap.get(roomEntity);
        const isOn = entity?.icon === "s";
        const entityType = entity?.type;

        const icon = entityType ? iconMap[entityType] : null;
        //Thermostats have no on/off: tapping anywhere opens their page.
        const isThermostat =
          entityType ===
          NSPanelRoomEntitiesPage_EntitySlot_EntityType.ENTITY_TYPE_THERMOSTAT;

        return (
          <div
            key={roomEntity}
            className={`grid border ${cardBorderShadow} ${totalEntities !== 4 ? "grid-cols-[1fr_2px_70px] md:grid-cols-[1fr_2px_100px]" : "grid-rows-[1fr_2px_1fr]"} items-center rounded-xl`}
          >
            <button
              onClick={() => {
                if (
                  entity?.type ===
                  NSPanelRoomEntitiesPage_EntitySlot_EntityType.ENTITY_TYPE_LIGHT
                ) {
                  navigate(`/webapp/lightpage/${entity.id}`);
                }
                if (entity && isThermostat) {
                  navigate(`/webapp/thermostatpage/${entity.id}`);
                }
                if (
                  entity?.type ===
                  NSPanelRoomEntitiesPage_EntitySlot_EntityType.ENTITY_TYPE_COVER
                ) {
                  navigate(`/webapp/coverpage/${entity.id}`);
                }
              }}
              className={`relative flex h-full min-w-0 ${cardBg} items-center ${totalEntities !== 4 ? "justify-start rounded-l-xl px-3" : "justify-center rounded-t-xl"} md:text-xl short:max-md:text-sm leading-tight select-none cursor-pointer active:opacity-60 duration-50 transition-all`}
            >
              <span className="min-w-0 short:truncate">{entity?.name}</span>
              {entity && icon ? (
                <div className="absolute top-2 left-2 md:top-3 md:left-3 short:static short:order-first short:mr-2">
                  {icon}
                </div>
              ) : (
                ""
              )}
            </button>
            <div
              className={`grid ${totalEntities !== 4 ? "grid-rows-[1fr_60%_1fr]" : "grid-cols-[1fr_60%_1fr]"} h-full`}
            >
              <div className={`${cardBg}`}></div>
              <div className={entity ? "bg-transparent" : cardBg}></div>
              <div className={`${cardBg}`}></div>
            </div>
            <div
              onClick={() => {
                if (entity && isThermostat) {
                  navigate(`/webapp/thermostatpage/${entity.id}`);
                } else if (entity && EntityPageId) {
                  sendToggleEntityFromEntitiesPage(EntityPageId, roomEntity);
                }
              }}
              className={`flex h-full ${cardBg} justify-center items-center ${totalEntities !== 4 ? "rounded-r-xl" : "rounded-b-xl"} ${entity ? "cursor-pointer" : ""}`}
            >
              {entity && isThermostat ? (
                <ThermostatSetpoint thermostatId={entity.id} />
              ) : entity ? (
                <div
                  className={`relative inline-flex h-6 w-10 md:h-7 md:w-12 short:h-6 short:w-10 rounded-full ${isOn ? "bg-[#ffc101] justify-end" : "bg-white/40 justify-start"}  p-1 transition-colors duration-200 ease-in-out select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
                >
                  <span
                    className={`h-4 w-4 md:h-5 md:w-5 short:h-4 short:w-4 inline-block rounded-full bg-white shadow-md transform transition-transform duration-200 ease-in-out`}
                  ></span>
                </div>
              ) : (
                ""
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
//The setpoint shown in place of the on/off switch. Its own component so the
//store hook isn't called inside EntityGrid's .map().
function ThermostatSetpoint({ thermostatId }: { thermostatId: number }) {
  const setpoint = useThermostatsStore(
    (state) => state.thermostats[thermostatId]?.thermostat?.setTemperature,
  );
  return (
    <span className="md:text-xl select-none">
      {formatTemperature(setpoint)}
    </span>
  );
}

export default EntityGrid;
