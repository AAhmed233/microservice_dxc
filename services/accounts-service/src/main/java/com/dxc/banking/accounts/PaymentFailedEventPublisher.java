package com.dxc.banking.accounts;

import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Signale a payments-service qu'un paiement, deja marque SENT de maniere
 * optimiste au moment de la creation, a en realite ete rejete par le controle
 * autoritaire (sous verrou) d'AccountBalanceService. Sans ce retour, le
 * Payment restait SENT en base payments-service alors qu'aucun argent n'avait
 * bouge : un solde affiche a l'utilisateur pouvait alors ne jamais refleter
 * un virement realmente non applique.
 */
@Component
public class PaymentFailedEventPublisher {

    private final RabbitTemplate rabbitTemplate;
    private final TopicExchange paymentsExchange;
    private final String failedRoutingKey;

    public PaymentFailedEventPublisher(RabbitTemplate rabbitTemplate,
                                        TopicExchange paymentsExchange,
                                        @Value("${payments.routing-key.failed}") String failedRoutingKey) {
        this.rabbitTemplate = rabbitTemplate;
        this.paymentsExchange = paymentsExchange;
        this.failedRoutingKey = failedRoutingKey;
    }

    public void publishPaymentFailed(Long paymentId, String reason) {
        rabbitTemplate.convertAndSend(paymentsExchange.getName(), failedRoutingKey,
                new PaymentFailedEvent(paymentId, reason));
    }
}
