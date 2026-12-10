package com.gpsalarm.journey;

import com.gpsalarm.common.exception.InvalidStateTransitionException;
import com.gpsalarm.journey.model.Journey;
import com.gpsalarm.journey.model.JourneyStateMachine;
import com.gpsalarm.journey.model.JourneyStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JourneyStateMachineTest {

    private JourneyStateMachine stateMachine;

    @BeforeEach
    void setUp() {
        stateMachine = new JourneyStateMachine();
    }

    @Test
    void happyPathTransitionsSucceed() {
        Journey journey = journeyInStatus(JourneyStatus.CREATED);

        stateMachine.transition(journey, JourneyStatus.ACTIVE);
        assertThat(journey.getJourneyStatus()).isEqualTo(JourneyStatus.ACTIVE);

        stateMachine.transition(journey, JourneyStatus.APPROACHING);
        assertThat(journey.getJourneyStatus()).isEqualTo(JourneyStatus.APPROACHING);

        stateMachine.transition(journey, JourneyStatus.TRIGGERED);
        assertThat(journey.getJourneyStatus()).isEqualTo(JourneyStatus.TRIGGERED);

        // Idempotent arrival trigger
        stateMachine.transition(journey, JourneyStatus.TRIGGERED);
        assertThat(journey.getJourneyStatus()).isEqualTo(JourneyStatus.TRIGGERED);

        stateMachine.transition(journey, JourneyStatus.COMPLETED);
        assertThat(journey.getJourneyStatus()).isEqualTo(JourneyStatus.COMPLETED);
    }

    @Test
    void pauseResumeAndProximityHysteresisTransitionsSucceed() {
        Journey journey = journeyInStatus(JourneyStatus.ACTIVE);

        stateMachine.transition(journey, JourneyStatus.PAUSED);
        assertThat(journey.getJourneyStatus()).isEqualTo(JourneyStatus.PAUSED);

        stateMachine.transition(journey, JourneyStatus.ACTIVE);
        assertThat(journey.getJourneyStatus()).isEqualTo(JourneyStatus.ACTIVE);

        stateMachine.transition(journey, JourneyStatus.APPROACHING);
        assertThat(journey.getJourneyStatus()).isEqualTo(JourneyStatus.APPROACHING);

        // Leaving geofence radius moves back from APPROACHING to ACTIVE
        stateMachine.transition(journey, JourneyStatus.ACTIVE);
        assertThat(journey.getJourneyStatus()).isEqualTo(JourneyStatus.ACTIVE);

        // Pausing from APPROACHING and resuming to ACTIVE
        stateMachine.transition(journey, JourneyStatus.APPROACHING);
        stateMachine.transition(journey, JourneyStatus.PAUSED);
        assertThat(journey.getJourneyStatus()).isEqualTo(JourneyStatus.PAUSED);

        stateMachine.transition(journey, JourneyStatus.ACTIVE);
        assertThat(journey.getJourneyStatus()).isEqualTo(JourneyStatus.ACTIVE);
    }

    @Test
    void directTriggerAndCancelTransitionsSucceed() {
        Journey activeToTriggered = journeyInStatus(JourneyStatus.ACTIVE);
        stateMachine.transition(activeToTriggered, JourneyStatus.TRIGGERED);
        assertThat(activeToTriggered.getJourneyStatus()).isEqualTo(JourneyStatus.TRIGGERED);

        for (JourneyStatus nonTerminal : new JourneyStatus[]{
                JourneyStatus.CREATED,
                JourneyStatus.ACTIVE,
                JourneyStatus.APPROACHING,
                JourneyStatus.PAUSED
        }) {
            Journey toCancel = journeyInStatus(nonTerminal);
            stateMachine.transition(toCancel, JourneyStatus.CANCELLED);
            assertThat(toCancel.getJourneyStatus()).isEqualTo(JourneyStatus.CANCELLED);

            Journey toFail = journeyInStatus(nonTerminal);
            stateMachine.transition(toFail, JourneyStatus.FAILED);
            assertThat(toFail.getJourneyStatus()).isEqualTo(JourneyStatus.FAILED);
        }
    }

    @ParameterizedTest
    @EnumSource(JourneyStatus.class)
    void transitionsOutOfCompletedThrowInvalidStateTransitionException(JourneyStatus target) {
        Journey completed = journeyInStatus(JourneyStatus.COMPLETED);
        assertThatThrownBy(() -> stateMachine.transition(completed, target))
                .isInstanceOf(InvalidStateTransitionException.class)
                .hasMessageContaining("COMPLETED");
    }

    @ParameterizedTest
    @EnumSource(JourneyStatus.class)
    void transitionsOutOfCancelledThrowInvalidStateTransitionException(JourneyStatus target) {
        Journey cancelled = journeyInStatus(JourneyStatus.CANCELLED);
        assertThatThrownBy(() -> stateMachine.transition(cancelled, target))
                .isInstanceOf(InvalidStateTransitionException.class)
                .hasMessageContaining("CANCELLED");
    }

    @ParameterizedTest
    @EnumSource(JourneyStatus.class)
    void transitionsOutOfFailedThrowInvalidStateTransitionException(JourneyStatus target) {
        Journey failed = journeyInStatus(JourneyStatus.FAILED);
        assertThatThrownBy(() -> stateMachine.transition(failed, target))
                .isInstanceOf(InvalidStateTransitionException.class)
                .hasMessageContaining("FAILED");
    }

    @Test
    void invalidNonTerminalTransitionsThrowInvalidStateTransitionException() {
        assertThatThrownBy(() -> stateMachine.transition(journeyInStatus(JourneyStatus.CREATED), JourneyStatus.COMPLETED))
                .isInstanceOf(InvalidStateTransitionException.class);
        assertThatThrownBy(() -> stateMachine.transition(journeyInStatus(JourneyStatus.CREATED), JourneyStatus.TRIGGERED))
                .isInstanceOf(InvalidStateTransitionException.class);
        assertThatThrownBy(() -> stateMachine.transition(journeyInStatus(JourneyStatus.ACTIVE), JourneyStatus.COMPLETED))
                .isInstanceOf(InvalidStateTransitionException.class);
        assertThatThrownBy(() -> stateMachine.transition(journeyInStatus(JourneyStatus.PAUSED), JourneyStatus.TRIGGERED))
                .isInstanceOf(InvalidStateTransitionException.class);
        assertThatThrownBy(() -> stateMachine.transition(journeyInStatus(JourneyStatus.TRIGGERED), JourneyStatus.CANCELLED))
                .isInstanceOf(InvalidStateTransitionException.class);
        assertThatThrownBy(() -> stateMachine.transition(journeyInStatus(JourneyStatus.TRIGGERED), JourneyStatus.ACTIVE))
                .isInstanceOf(InvalidStateTransitionException.class);
    }

    private Journey journeyInStatus(JourneyStatus status) {
        Journey journey = new Journey();
        journey.setJourneyStatus(status);
        return journey;
    }
}
