package com.gpsalarm.common.exception;

import org.springframework.http.HttpStatus;

public class InvalidStateTransitionException extends AppException {
    public InvalidStateTransitionException(String message) {
        super(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", message);
    }
}
