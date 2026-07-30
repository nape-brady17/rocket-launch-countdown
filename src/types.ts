export interface Launch {
  id: string;
  name: string;
  net: string;
  status: string;
  statusId: number;
  provider: string;
  rocket: string;
  mission: string | null;
  missionDescription: string | null;
  orbit: string | null;
  pad: string;
  location: string;
  image: string | null;
  probability: number | null;
  webcastLive: boolean;
}

export interface LaunchApiStatus {
  id: number;
  name: string;
  abbrev: string;
  description: string;
}

export interface LaunchApiProvider {
  id: number;
  name: string;
  type: string;
}

export interface LaunchApiRocketConfig {
  id: number;
  name: string;
  family: string;
  full_name: string;
  variant: string;
}

export interface LaunchApiRocket {
  id: number;
  configuration: LaunchApiRocketConfig;
}

export interface LaunchApiOrbit {
  id: number;
  name: string;
  abbrev: string;
}

export interface LaunchApiMission {
  id: number;
  name: string;
  description: string;
  type: string;
  orbit: LaunchApiOrbit;
}

export interface LaunchApiLocation {
  id: number;
  name: string;
  country_code: string;
  timezone_name: string;
}

export interface LaunchApiPad {
  id: number;
  name: string;
  location: LaunchApiLocation;
  map_url: string;
  latitude: string;
  longitude: string;
}

export interface LaunchApiImage {
  id: number;
  name: string;
  image_url: string;
  thumbnail_url: string;
}

export interface LaunchApiResult {
  id: string;
  name: string;
  net: string;
  status: LaunchApiStatus;
  launch_service_provider: LaunchApiProvider;
  rocket: LaunchApiRocket;
  mission: LaunchApiMission | null;
  pad: LaunchApiPad;
  image: LaunchApiImage | null;
  webcast_live: boolean;
  probability: number | null;
  failreason: string;
  holdreason: string;
}

export interface LaunchApiResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: LaunchApiResult[];
}
