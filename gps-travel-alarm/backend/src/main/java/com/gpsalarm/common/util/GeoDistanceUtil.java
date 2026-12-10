package com.gpsalarm.common.util;

/**
 * Geographic distance utilities implementing the Haversine formula.
 */
public final class GeoDistanceUtil {

    public static final double EARTH_RADIUS_METERS = 6_371_000.0;

    private GeoDistanceUtil() {
    }

    /**
     * Calculates great-circle distance in meters between two WGS84 coordinates.
     */
    public static double calculateHaversineMeters(double lat1, double lon1, double lat2, double lon2) {
        validateCoordinate(lat1, -90.0, 90.0, "latitude");
        validateCoordinate(lat2, -90.0, 90.0, "latitude");
        validateCoordinate(lon1, -180.0, 180.0, "longitude");
        validateCoordinate(lon2, -180.0, 180.0, "longitude");

        double phi1 = Math.toRadians(lat1);
        double phi2 = Math.toRadians(lat2);
        double deltaPhi = Math.toRadians(lat2 - lat1);
        double deltaLambda = Math.toRadians(lon2 - lon1);

        double sinHalfPhi = Math.sin(deltaPhi / 2.0);
        double sinHalfLambda = Math.sin(deltaLambda / 2.0);

        double a = (sinHalfPhi * sinHalfPhi)
                + Math.cos(phi1) * Math.cos(phi2) * (sinHalfLambda * sinHalfLambda);
        double c = 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0.0, 1.0 - a)));

        return EARTH_RADIUS_METERS * c;
    }

    private static void validateCoordinate(double value, double min, double max, String label) {
        if (Double.isNaN(value) || Double.isInfinite(value) || value < min || value > max) {
            throw new IllegalArgumentException("Invalid " + label + ": " + value);
        }
    }
}
